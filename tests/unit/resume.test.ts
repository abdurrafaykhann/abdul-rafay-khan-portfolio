import { describe, expect, it } from "vitest";
import { downloadUrl } from "@/lib/resume";

describe("CV download link", () => {
  it("asks Storage to send the file as a download", () => {
    expect(
      downloadUrl("https://x.co/storage/v1/object/public/media/cv.pdf"),
    ).toBe(
      "https://x.co/storage/v1/object/public/media/cv.pdf?download=Abdul_Rafay_Khan_CV.pdf",
    );
  });

  it("leaves any other address alone", () => {
    expect(downloadUrl("/cv.pdf")).toBe("/cv.pdf");
  });
});
