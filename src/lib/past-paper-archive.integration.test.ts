import { afterEach, describe, expect, it, vi } from "vitest";
import { getPastPaperArchiveAsset, getPastPaperArchiveByTopic, getPastPaperArchiveDetail } from "./past-paper-archive";

vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));

afterEach(() => vi.unstubAllEnvs());

describe("packaged past papers", () => {
  it("indexes the real Biology archive", async () => {
    const years = await getPastPaperArchiveByTopic({ subjectId: "biology", level: "HL", topicId: "general" });
    expect(years.flatMap(year => year.questions).length).toBeGreaterThan(100);
  }, 30_000);

  it("loads a real Maths question and its scanned page on demand", async () => {
    vi.stubEnv("PAST_PAPER_ASSET_BUCKET", "");
    vi.stubEnv("PAST_PAPER_ASSET_BASE_URL", "");
    const years = await getPastPaperArchiveByTopic({ subjectId: "maths", level: "HL", topicId: "general" });
    const question = years.flatMap(year => year.questions).find(item => item.hasVisual);
    expect(question).toBeDefined();
    const input = { subjectId: "maths", id: question!.id };
    const detail = await getPastPaperArchiveDetail(input);
    expect(detail?.questionText).toContain("/api/past-paper-archive?");
    const asset = await getPastPaperArchiveAsset({ ...input, assetIndex: 0 });
    expect(asset && "bytes" in asset && asset.bytes.byteLength > 0).toBe(true);
  }, 30_000);
});
