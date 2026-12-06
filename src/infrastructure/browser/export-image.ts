import { messages } from "../../shared/i18n/translations";

export async function iconData(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw Error(messages.exportImageLoadFailed);
  const bitmap = await createImageBitmap(await response.blob());
  const scale = Math.min(64 / bitmap.width, 64 / bitmap.height);
  const width = Math.max(1, Math.round(bitmap.width * scale)),
    height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (!blob) throw Error(messages.imagePreparationFailed);
  return {
    data: new Uint8Array(await blob.arrayBuffer()),
    url: canvas.toDataURL("image/png"),
    width,
    height,
  };
}
