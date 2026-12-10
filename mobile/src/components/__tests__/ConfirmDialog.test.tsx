import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { FontScaleProvider } from '@/contexts/FontScaleContext';
import { GitaLanguageProvider } from '@/data/gita/language';
import { ThemeProvider } from '@/theme/ThemeContext';
import ConfirmDialog from '../ConfirmDialog';

function dialog(visible: boolean, onConfirm: () => void, onCancel: () => void) {
  return (
    <GitaLanguageProvider initialLang="en">
      <FontScaleProvider><ThemeProvider>
        <ConfirmDialog visible={visible} title="Discard changes?" confirmLabel="Discard" cancelLabel="Keep editing"
          onConfirm={onConfirm} onCancel={onCancel} testID="discard" />
      </ThemeProvider></FontScaleProvider>
    </GitaLanguageProvider>
  );
}
const button = (tree: TestRenderer.ReactTestRenderer, id: string) =>
  tree.root.findAll((n) => typeof n.type !== 'string' && n.props.testID === id && typeof n.props.onPress === 'function')[0];

test('Confirm runs once per showing, however fast it is tapped, and works again when reopened', async () => {
  const onConfirm = jest.fn();
  const onCancel = jest.fn();
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => { tree = TestRenderer.create(dialog(true, onConfirm, onCancel)); });
  const confirm = button(tree, 'discard-confirm');
  act(() => {
    confirm.props.onPress();
    confirm.props.onPress();
    confirm.props.onPress();
  });
  expect(onConfirm).toHaveBeenCalledTimes(1);

  await act(async () => { tree.update(dialog(false, onConfirm, onCancel)); });
  expect(button(tree, 'discard-confirm')).toBeUndefined();
  await act(async () => { tree.update(dialog(true, onConfirm, onCancel)); });
  act(() => button(tree, 'discard-confirm').props.onPress());
  expect(onConfirm).toHaveBeenCalledTimes(2);
  expect(onCancel).not.toHaveBeenCalled();
  act(() => tree.unmount());
});

test('Cancel is never latched', async () => {
  const onConfirm = jest.fn();
  const onCancel = jest.fn();
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => { tree = TestRenderer.create(dialog(true, onConfirm, onCancel)); });
  act(() => button(tree, 'discard-cancel').props.onPress());
  expect(onCancel).toHaveBeenCalledTimes(1);
  expect(onConfirm).not.toHaveBeenCalled();
  act(() => tree.unmount());
});
