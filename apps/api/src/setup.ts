/**
 * Prepares an empty production database. Deletes nothing and is safe to run again: it only adds what is missing.
 *
 *   ADMIN_EMAIL=you@your-domain ADMIN_PASSWORD=… pnpm --filter api setup:prod
 *
 * - the 27 governorates with default shipping fees (edit them in Admin → Shipping)
 * - the starting category tree (edit it in Admin → Categories)
 * - the legal and info pages, as placeholders to replace in Admin → Content
 * - the first super admin, if there is none yet
 */
import 'dotenv/config';
import * as argon2 from 'argon2';
import mongoose from 'mongoose';
import { GOVERNORATES, insertCategories, PAGES } from './db/reference';
import { MODELS } from './db/schemas';

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not set');
  await mongoose.connect(uri);
  const M: Record<string, mongoose.Model<any>> = {};
  for (const { name, schema } of MODELS) M[name] = mongoose.model(name, schema);
  for (const m of Object.values(M)) await m.createIndexes();

  if (await M.Governorate.exists({})) console.log('Governorates: already there');
  else console.log(`Governorates: added ${(await M.Governorate.insertMany(GOVERNORATES)).length}`);

  if (await M.Category.exists({})) console.log('Categories: already there');
  else console.log(`Categories: added ${Object.keys(await insertCategories(M.Category)).length}`);

  let pages = 0;
  for (const p of PAGES) pages += (await M.Page.updateOne({ slug: p.slug }, { $setOnInsert: p }, { upsert: true })).upsertedCount;
  console.log(pages ? `Pages: added ${pages} placeholders, replace their text in Admin → Content before launch` : 'Pages: already there');

  if (await M.User.exists({ role: 'ADMIN' })) console.log('Admin: already there');
  else {
    const { ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = process.env;
    if (!email || !password) throw new Error('There is no admin yet. Set ADMIN_EMAIL and ADMIN_PASSWORD for this run.');
    if (password.length < 12) throw new Error('ADMIN_PASSWORD must be at least 12 characters');
    if (await M.User.exists({ email: email.toLowerCase() })) throw new Error(`${email} already belongs to a customer account; use another address for the admin`);
    await M.User.create({ name: 'OTD Admin', email, passwordHash: await argon2.hash(password), role: 'ADMIN', adminPerms: ['*'], emailVerifiedAt: new Date() });
    console.log(`Admin: created ${email}`);
  }

  const demo = await M.User.countDocuments({ email: /@otd\.test$/ });
  if (demo) console.warn(`WARNING: ${demo} demo account(s) (@otd.test) exist here and their passwords are public. Remove them before launch.`);
  await mongoose.disconnect();
}

main().catch(async (e: Error) => {
  console.error(`✖ ${e.message}`);
  await mongoose.disconnect();
  process.exit(1);
});
