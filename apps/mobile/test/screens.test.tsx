import { fireEvent, render, waitFor } from '@testing-library/react-native';
import en from '@otd/shared/messages/en.json';
import app from '../messages/en.json';
import { I18nProvider, useLocale, useTranslations } from '@/lib/i18n';
import { save } from '@/lib/storage';
import { Button, Input } from '@/ui';

const wrap = (ui: React.ReactElement) => render(<I18nProvider>{ui}</I18nProvider>);

describe('buttons', () => {
  it('do nothing and look faded while disabled', async () => {
    const press = jest.fn();
    const r = await wrap(<Button disabled onPress={press} testID="b">Save</Button>);
    const b = await waitFor(() => r.getByTestId('b'));
    await fireEvent.press(b);
    expect(press).not.toHaveBeenCalled();
    expect(b.props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('say they are busy and ignore a second tap', async () => {
    const press = jest.fn();
    const r = await wrap(<Button loading onPress={press} testID="b">Pay</Button>);
    const b = await waitFor(() => r.getByTestId('b'));
    await fireEvent.press(b);
    expect(press).not.toHaveBeenCalled();
    expect(b.props.accessibilityState).toMatchObject({ busy: true });
  });
});

it('number fields turn Arabic digits into numbers', async () => {
  const change = jest.fn();
  const r = await wrap(<Input label="Price" number="decimal" value="" onChangeText={change} testID="i" />);
  await fireEvent.changeText(await waitFor(() => r.getByTestId('i')), '٤٥٫٥');
  expect(change).toHaveBeenLastCalledWith('45.5');
});

it('starts in the language chosen last time, with the texts of the website and the app', async () => {
  await save('otd-locale', 'en');
  const Texts = () => <Button>{`${useLocale()} ${useTranslations('errorPage')('retry')} ${useTranslations('app')('home')}`}</Button>;
  const r = await wrap(<Texts />);
  await waitFor(() => r.getByText(`en ${en.errorPage.retry} ${app.home}`));
});
