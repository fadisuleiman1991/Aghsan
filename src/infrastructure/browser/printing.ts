export const openPrintWindow = () => window.open("", "_blank");

export function printWhenImagesReady(popup: Window) {
  popup.document.close();
  popup.focus();
  Promise.all(
    Array.from(popup.document.images).map((image) =>
      image.complete
        ? Promise.resolve()
        : new Promise((resolve) => {
            image.onload = resolve;
            image.onerror = resolve;
          }),
    ),
  ).then(() => popup.print());
}
