import { readTextFromImage, getDlMatchState } from "./governmentId";

const rotateImage = async (file, degrees) => {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    const sideways = degrees % 180 !== 0;
    canvas.width = sideways ? bitmap.height : bitmap.width;
    canvas.height = sideways ? bitmap.width : bitmap.height;

    const ctx = canvas.getContext("2d");
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((degrees * Math.PI) / 180);
    ctx.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);

    const blob = await new Promise((resolve) =>
        canvas.toBlob(resolve, file.type)
    );
    return new File([blob], file.name, { type: file.type });
};

// Read the image at all four angles.
export const readTextAllAngles = async (file) => {
    const texts = [await readTextFromImage(file)];

    for (const degrees of [90, 180, 270]) {
        texts.push(
            await readTextFromImage(await rotateImage(file, degrees))
        );
    }

    return texts.filter(Boolean).join("\n");
};

// Also accept numbers printed with spaces, hyphens or dots.
export const matchIdNumber = (ocrText, number) => {
    const state = getDlMatchState(ocrText, number);
    const clean = String(number || "").toUpperCase().replace(/[^A-Z0-9]/g, "");

    if (state === "match" || clean.length < 6) return state;

    const pattern = new RegExp(
        "(?<![A-Z0-9][-.]?)" +
            clean.split("").join("[ \\-–.]*") +
            "(?![-.]?[A-Z0-9])"
    );

    return pattern.test(String(ocrText).toUpperCase()) ? "match" : state;
};