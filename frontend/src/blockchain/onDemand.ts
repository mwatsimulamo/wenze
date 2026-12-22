/**
 * Fonctions Cardano chargées au moment où on les utilise.
 * Leur code pèse plusieurs Mo : une page ordinaire ne doit pas l'attendre.
 */
type Fn = (...args: any[]) => Promise<any>;
const onDemand = <F extends Fn>(find: () => Promise<F>) =>
  (async (...args: Parameters<F>) => (await find())(...args)) as F;

export const initLucid = onDemand(async () => (await import('./lucidService')).initLucid);
export const prepareAdaPayment = onDemand(async () => (await import('./prepareAdaPayment')).prepareAdaPayment);
export const prepareAdaRelease = onDemand(async () => (await import('./prepareAdaRelease')).prepareAdaRelease);
export const checkEscrowStatus = onDemand(async () => (await import('./escrowContract')).checkEscrowStatus);
export const cancelEscrow = onDemand(async () => (await import('./escrowContract')).cancelEscrow);
export const resetLucid = async () => (await import('./lucidService')).resetLucid();
