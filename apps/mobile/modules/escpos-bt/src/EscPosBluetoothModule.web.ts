/**
 * The Windows app has no Bluetooth printing yet (receipts are plan.md §3.3, once the printer
 * arrives), so it answers as a tablet with Bluetooth off would.
 */

export interface PairedPrinter {
  name: string;
  address: string;
}

const unavailable = () =>
  Promise.reject(
    Object.assign(new Error('Printing from the Windows app is not ready yet'), {
      code: 'BLUETOOTH_UNAVAILABLE',
    }),
  );

export default {
  listBondedAsync: (): Promise<PairedPrinter[]> => unavailable(),
  connectAsync: (_address: string): Promise<void> => unavailable(),
  writeAsync: (_base64: string): Promise<void> => unavailable(),
  disconnectAsync: (): Promise<void> => Promise.resolve(),
  isConnected: () => false,
};
