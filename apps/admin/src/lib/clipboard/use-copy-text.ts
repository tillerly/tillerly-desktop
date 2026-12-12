import { useMutation } from '@tanstack/react-query';
import { copyText } from '@tillerly/ui/lib/clipboard/clipboard';

// A text already on screen, copied on a click: its failure is the mutation's error, shown beside the
// button. An invitation's link and a password link use it.
export const useCopyText = () => useMutation({ mutationFn: (text: string) => copyText(text) });
