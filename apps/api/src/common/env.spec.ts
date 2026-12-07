import { assertEnv, assertSeedTarget, checkEnv } from './env';

const strong = (c: string) => c.repeat(64);
const prod = {
  NODE_ENV: 'production',
  MONGODB_URI: 'mongodb+srv://u:p@cluster0.example.mongodb.net/otd',
  JWT_ACCESS_SECRET: strong('a'),
  JWT_REFRESH_SECRET: strong('b'),
  PROXY_SECRET: strong('c'),
  WEB_ORIGIN: 'https://otd.example',
  R2_BUCKET: 'otd',
  R2_PUBLIC_BUCKET: 'otd-media',
  SMTP_HOST: 'smtp.resend.com',
};

describe('checkEnv', () => {
  it('accepts a complete production configuration', () => {
    expect(checkEnv(prod)).toEqual({ errors: [], warnings: [] });
  });

  it('rejects placeholder, short or shared JWT secrets in production', () => {
    expect(checkEnv({ ...prod, JWT_ACCESS_SECRET: 'change-me' }).errors.join()).toMatch(/JWT_ACCESS_SECRET must be a random value/);
    expect(checkEnv({ ...prod, JWT_REFRESH_SECRET: 'short' }).errors.join()).toMatch(/JWT_REFRESH_SECRET/);
    expect(checkEnv({ ...prod, JWT_REFRESH_SECRET: prod.JWT_ACCESS_SECRET }).errors.join()).toMatch(/must be different/);
  });

  it('requires https origin, a real database and durable uploads in production', () => {
    const r = checkEnv({ ...prod, WEB_ORIGIN: 'http://otd.example', MONGODB_URI: 'mongodb://localhost:27017/otd', R2_BUCKET: undefined });
    expect(r.errors).toHaveLength(3);
    expect(checkEnv({ ...prod, R2_BUCKET: undefined, ALLOW_DISK_UPLOADS: 'true' }).errors).toEqual([]);
  });

  it('requires the secret shared with the web app in production', () => {
    for (const PROXY_SECRET of [undefined, 'short', 'change-me-'.repeat(5)]) expect(checkEnv({ ...prod, PROXY_SECRET }).errors).toEqual([expect.stringMatching(/PROXY_SECRET/)]);
    expect(checkEnv({ ...prod, NODE_ENV: 'development', PROXY_SECRET: undefined }).errors).toEqual([]);
  });

  it('warns when images are not served from a public bucket', () => {
    expect(checkEnv({ ...prod, R2_PUBLIC_BUCKET: undefined })).toEqual({ errors: [], warnings: [expect.stringMatching(/R2_PUBLIC_BUCKET/)] });
  });

  it('only warns in development', () => {
    const r = checkEnv({ NODE_ENV: 'development', JWT_ACCESS_SECRET: 'change-me', JWT_REFRESH_SECRET: 'change-me-too' });
    expect(r.errors).toEqual([]);
    expect(r.warnings.length).toBeGreaterThanOrEqual(3);
  });

  it('accepts Brevo as the email provider, but only with a sender address', () => {
    expect(checkEnv({ ...prod, SMTP_HOST: undefined, BREVO_API_KEY: 'xkeysib-1', MAIL_FROM: 'OTD <no-reply@otd.example>' })).toEqual({ errors: [], warnings: [] });
    expect(checkEnv({ ...prod, SMTP_HOST: undefined, BREVO_API_KEY: 'xkeysib-1' }).errors.join()).toMatch(/MAIL_FROM/);
    expect(checkEnv({ ...prod, SMTP_HOST: undefined }).warnings.join()).toMatch(/No email provider/);
  });

  it('assertEnv throws with every problem listed', () => {
    const warn = jest.fn();
    expect(() => assertEnv({ ...prod, JWT_ACCESS_SECRET: '', WEB_ORIGIN: '' }, { warn })).toThrow(/JWT_ACCESS_SECRET is not set[\s\S]*WEB_ORIGIN/);
  });
});

describe('assertSeedTarget', () => {
  const remote = 'mongodb+srv://u:p@cluster0.example.mongodb.net/otd?retryWrites=true';
  it('allows databases on this computer', () => {
    for (const uri of ['mongodb://localhost:27017/otd', 'mongodb://127.0.0.1/otd_test', 'mongodb://u:p@localhost:27017,localhost:27018/otd?replicaSet=rs']) expect(() => assertSeedTarget(uri, {})).not.toThrow();
  });
  it('refuses remote databases and production', () => {
    for (const uri of [remote, 'mongodb://localhost.evil.example/otd', 'mongodb://localhost:27017,db.example:27017/otd', 'nonsense']) expect(() => assertSeedTarget(uri, {})).toThrow(/Refusing to wipe/);
    expect(() => assertSeedTarget('mongodb://localhost/otd', { NODE_ENV: 'production' })).toThrow(/never runs/);
  });
  it('needs the exact name of a remote database to go ahead', () => {
    expect(() => assertSeedTarget(remote, { SEED_REMOTE_DB: 'yes' })).toThrow();
    expect(() => assertSeedTarget(remote, { SEED_REMOTE_DB: 'otd' })).not.toThrow();
  });
});
