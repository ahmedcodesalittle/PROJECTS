import { Notice } from '@/ui/Notice';

export default function NotFound() {
  return (
    <Notice title="There is no page here" link={{ href: '/', label: 'Back to the board' }}>
      The address may be mistyped. The board is where you left it.
    </Notice>
  );
}
