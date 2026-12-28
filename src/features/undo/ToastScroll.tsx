import { ScrollView, View, type ScrollViewProps } from 'react-native';

import { useToastSpace } from '@/hooks/useToastSpace';

/** Room under a list's last item while the "Відмінити" toast is over it, so the item can be scrolled
 * clear; nothing while the toast is away. For a FlashList, as its `ListFooterComponent`. */
export const ToastSpacer = () => {
  const toastSpace = useToastSpace();
  return toastSpace > 0 ? <View style={{ height: toastSpace }} /> : null;
};

/** A ScrollView that makes room for the toast by itself: a screen's scroll uses it in place of a bare
 * ScrollView, so the room is never forgotten. */
export const ToastScrollView = ({ children, ...props }: ScrollViewProps) => (
  <ScrollView {...props}>
    {children}
    <ToastSpacer />
  </ScrollView>
);
