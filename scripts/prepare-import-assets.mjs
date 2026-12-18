import { mkdir, copyFile, readdir, cp } from "node:fs/promises";
await mkdir("public/ocr/core", { recursive: true });
await mkdir("public/ocr/lang", { recursive: true });
await mkdir("public/pdf", { recursive: true });
await copyFile("node_modules/tesseract.js/dist/worker.min.js", "public/ocr/worker.min.js");
await copyFile(
  "node_modules/tesseract.js/dist/worker.min.js.LICENSE.txt",
  "public/ocr/LICENSE.txt",
);
for (const name of await readdir("node_modules/tesseract.js-core"))
  if (name.endsWith("-lstm.wasm.js"))
    await copyFile("node_modules/tesseract.js-core/" + name, "public/ocr/core/" + name);
for (const code of ["ara", "eng", "deu"])
  await copyFile(
    `node_modules/@tesseract.js-data/${code}/4.0.0_best_int/${code}.traineddata.gz`,
    `public/ocr/lang/${code}.traineddata.gz`,
  );
for (const file of ["pdf.worker.min.mjs", "pdf.renderer.min.mjs"])
  await copyFile("node_modules/pdfjs-dist/build/" + file, "public/pdf/" + file);
for (const folder of ["cmaps", "standard_fonts", "wasm"])
  await cp("node_modules/pdfjs-dist/" + folder, "public/pdf/" + folder, { recursive: true });
console.log("Prepared self-hosted PDF and OCR engines and Arabic/English/German language models");
