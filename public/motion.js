/** Whether this screen keeps still. The table has its own switch, data-motion on the page. Every other screen does what its device is set to. */
export const still = () => ({ on: false, off: true })[document.documentElement.dataset.motion] ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
