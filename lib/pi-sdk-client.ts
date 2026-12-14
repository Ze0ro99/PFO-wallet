export type ConnectedPiWallet = {
  username: string | null;
  walletAddress: string;
};

type PiAuthResult = {
  accessToken: string;
  user?: {
    uid?: string;
    username?: string;
    wallet_address?: string;
  };
};

type PiSdk = {
  init(config: { version: string; sandbox?: boolean }): Promise<void> | void;
  authenticate(
    scopes: string[],
    onIncompletePaymentFound: (payment: unknown) => void
  ): Promise<PiAuthResult>;
};

declare global {
  interface Window {
    Pi?: PiSdk;
    __pfoWalletPiInit?: Promise<void>;
  }
}

const PI_ADDRESS_PATTERN = /^G[A-Z2-7]{55}$/;

export async function connectPiWallet(): Promise<ConnectedPiWallet> {
  if (typeof window === "undefined") {
    throw new Error("Pi Wallet can only be connected in a browser.");
  }
  if (!window.Pi) {
    throw new Error("Pi SDK is unavailable. Open this portal in Pi Browser and check that the app is registered.");
  }

  if (!window.__pfoWalletPiInit) {
    const init = Promise.resolve(window.Pi.init({ version: "2.0" })).then(() => undefined);
    window.__pfoWalletPiInit = init;
    try {
      await init;
    } catch (error) {
      delete window.__pfoWalletPiInit;
      throw error;
    }
  } else {
    await window.__pfoWalletPiInit;
  }

  const auth = await window.Pi.authenticate(
    ["username", "wallet_address"],
    () => undefined
  );
  const walletAddress = auth?.user?.wallet_address?.trim() ?? "";
  if (!PI_ADDRESS_PATTERN.test(walletAddress)) {
    throw new Error("Pi did not return a valid public wallet address. Check the wallet_address permission in the Developer Portal.");
  }

  return {
    username: typeof auth.user?.username === "string" ? auth.user.username : null,
    walletAddress,
  };
}
