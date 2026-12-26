using System.Text.Json;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace PlatformApi.Services;

public static class PdfReportService
{
    public static byte[] GenerateAnalysisPdf(string analysisJson)
    {
        QuestPDF.Settings.License = LicenseType.Community;

        using var doc = JsonDocument.Parse(analysisJson);
        var root = doc.RootElement;

        var meta = root.GetProperty("meta");
        var input = root.GetProperty("input");
        var natal = root.GetProperty("natal");
        var asc = natal.GetProperty("ascendant");
        var dashaActive = root.GetProperty("dashas").GetProperty("active");
        var diag = root.GetProperty("diagnosis");
        var gochara = diag.GetProperty("gochara");
        var sadeSati = gochara.GetProperty("sade_sati");

        var name = meta.GetProperty("full_name").GetString() ?? "Native";
        var place = meta.GetProperty("place_name").GetString() ?? "";
        var birthDate = input.GetProperty("birth_date").GetString() ?? "";
        var birthTime = input.GetProperty("birth_time").GetString() ?? "";
        var utcOffset = input.GetProperty("utc_offset_label").GetString() ?? "";
        var asOf = diag.GetProperty("as_of_date").GetString() ?? "";
        var ayanamsa = natal.GetProperty("ayanamsa_key").GetString() ?? "LAHIRI";
        var overallScore = diag.GetProperty("overall_pressure_score").GetInt32();

        var md = dashaActive.GetProperty("mahadasha").GetProperty("lord").GetString();
        var ad = dashaActive.GetProperty("antardasha").GetProperty("lord").GetString();
        var adEnd = dashaActive.GetProperty("antardasha").GetProperty("end").GetString();
        var pd = dashaActive.GetProperty("pratyantardasha").GetProperty("lord").GetString();

        var pdf = Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.Margin(36);
                page.DefaultTextStyle(x => x.FontSize(9.5f).FontColor("#1b2230"));

                page.Header().BorderBottom(1).BorderColor("#cfc3af").PaddingBottom(8).Row(row =>
                {
                    row.RelativeItem().Column(col =>
                    {
                        col.Item().Text("JYOTISH STUDIO").FontSize(16).Bold().FontColor("#a65e1e");
                        col.Item().Text("Multi-Paddhati Vedic Astrology & Upaya Report").FontSize(9).FontColor("#5a6270");
                    });
                    row.ConstantItem(170).AlignRight().Column(col =>
                    {
                        col.Item().Text(name).Bold().FontSize(11);
                        col.Item().Text($"{birthDate} · {birthTime} ({utcOffset})").FontSize(8).FontColor("#5a6270");
                        col.Item().Text(place).FontSize(8).FontColor("#5a6270");
                    });
                });

                page.Content().PaddingVertical(14).Column(col =>
                {
                    col.Spacing(12);

                    // Summary Row
                    col.Item().Background("#f8f5ef").Border(1).BorderColor("#e4dccd").Padding(10).Row(r =>
                    {
                        r.RelativeItem().Column(c =>
                        {
                            c.Item().Text("ASCENDANT & AYANAMSA").FontSize(7).Bold().FontColor("#767d8b");
                            c.Item().Text($"{asc.GetProperty("sign").GetString()} {asc.GetProperty("dms").GetString()}").Bold();
                            c.Item().Text($"{ayanamsa} · As of {asOf}").FontSize(8).FontColor("#4e5666");
                        });
                        r.RelativeItem().Column(c =>
                        {
                            c.Item().Text("ACTIVE VIMSHOTTARI DASHA").FontSize(7).Bold().FontColor("#767d8b");
                            c.Item().Text($"{md} › {ad} › {pd}").Bold();
                            c.Item().Text($"AD ends {adEnd}").FontSize(8).FontColor("#4e5666");
                        });
                        r.RelativeItem().Column(c =>
                        {
                            c.Item().Text("GOCHARA & PRESSURE").FontSize(7).Bold().FontColor("#767d8b");
                            c.Item().Text(sadeSati.GetProperty("active").GetBoolean()
                                ? $"Sade Sati ({sadeSati.GetProperty("phase").GetString()})"
                                : "No Sade Sati").Bold();
                            c.Item().Text($"Overall Index: {overallScore} / 100").FontSize(8).FontColor("#a65e1e").Bold();
                        });
                    });

                    // Grounded Executive Narrative
                    if (root.TryGetProperty("narrative", out var narrative) &&
                        narrative.TryGetProperty("paragraphs", out var paras))
                    {
                        col.Item().Column(c =>
                        {
                            c.Spacing(4);
                            c.Item().Text("Executive Summary").FontSize(12).Bold().FontColor("#1b2230");
                            foreach (var p in paras.EnumerateArray())
                            {
                                c.Item().Text(p.GetString() ?? "").FontSize(9).LineHeight(1.35f).FontColor("#374151");
                            }
                        });
                    }

                    // Life Domains Table
                    col.Item().Column(c =>
                    {
                        c.Spacing(5);
                        c.Item().Text("Life Domain Diagnosis (Natal × Dasha × Gochara)").FontSize(12).Bold();
                        c.Item().Table(table =>
                        {
                            table.ColumnsDefinition(cd =>
                            {
                                cd.RelativeColumn(2.2f);
                                cd.ConstantColumn(60);
                                cd.ConstantColumn(95);
                                cd.RelativeColumn(1.5f);
                                cd.RelativeColumn(2.5f);
                            });

                            table.Header(h =>
                            {
                                foreach (var title in new[] { "Domain", "Score", "Status", "Root Planets", "Key Finding" })
                                {
                                    h.Cell().Background("#f1ece2").Padding(5).Text(title).FontSize(8).Bold();
                                }
                            });

                            foreach (var dom in diag.GetProperty("domains").EnumerateArray())
                            {
                                var roots = string.Join(", ", dom.GetProperty("root_planets").EnumerateArray().Select(x => x.GetString()));
                                var topEv = dom.GetProperty("evidence").EnumerateArray()
                                    .FirstOrDefault(e => e.GetProperty("polarity").GetString() == "FRICTION");
                                var evText = topEv.ValueKind == JsonValueKind.Object
                                    ? topEv.GetProperty("factor").GetString() ?? ""
                                    : dom.GetProperty("consensus").GetString() ?? "";

                                table.Cell().BorderBottom(0.5f).BorderColor("#e4dccd").Padding(5).Text(dom.GetProperty("label").GetString()).Bold();
                                table.Cell().BorderBottom(0.5f).BorderColor("#e4dccd").Padding(5).Text($"{dom.GetProperty("pressure_score").GetInt32()}/100");
                                table.Cell().BorderBottom(0.5f).BorderColor("#e4dccd").Padding(5).Text(dom.GetProperty("status_label").GetString());
                                table.Cell().BorderBottom(0.5f).BorderColor("#e4dccd").Padding(5).Text(roots);
                                table.Cell().BorderBottom(0.5f).BorderColor("#e4dccd").Padding(5).Text(evText).FontSize(8);
                            }
                        });
                    });

                    // Recommended Remedies
                    col.Item().Column(c =>
                    {
                        c.Spacing(5);
                        c.Item().Text("Recommended Upayas (Pacification & Alignment)").FontSize(12).Bold();
                        foreach (var rem in diag.GetProperty("master_remedies").EnumerateArray().Take(8))
                        {
                            c.Item().Background("#fdfbf7").Border(0.5f).BorderColor("#e4dccd").Padding(6).Column(rc =>
                            {
                                rc.Item().Text($"[{rem.GetProperty("planet").GetString()} · {rem.GetProperty("tradition").GetString()}] {rem.GetProperty("title").GetString()}").Bold().FontSize(9);
                                rc.Item().Text(rem.GetProperty("instructions").GetString() ?? "").FontSize(8.2f).FontColor("#374151");
                            });
                        }
                    });

                    // Gemstone Safety Audit
                    col.Item().Column(c =>
                    {
                        c.Spacing(5);
                        c.Item().Text("Gemstone Safety Audit").FontSize(12).Bold();
                        tableGem(c, diag.GetProperty("gemstone_safety_audit"));
                    });

                    col.Item().PaddingTop(6).BorderTop(0.5f).BorderColor("#e4dccd")
                        .Text("Disclaimer: Traditional Vedic astrological tendencies are provided for reflection and cultural guidance only — never as medical, legal, or financial advice or guaranteed cures.")
                        .FontSize(7.5f).Italic().FontColor("#6b7280");
                });

                page.Footer().AlignCenter().Text(txt =>
                {
                    txt.Span("Generated by Jyotish Studio (Swiss Ephemeris) · Page ").FontSize(7.5f).FontColor("#767d8b");
                    txt.CurrentPageNumber().FontSize(7.5f).FontColor("#767d8b");
                });
            });
        });

        return pdf.GeneratePdf();
    }

    private static void tableGem(ColumnDescriptor c, JsonElement audit)
    {
        c.Item().Table(table =>
        {
            table.ColumnsDefinition(cd =>
            {
                cd.ConstantColumn(65);
                cd.ConstantColumn(125);
                cd.ConstantColumn(110);
                cd.RelativeColumn();
            });
            table.Header(h =>
            {
                foreach (var title in new[] { "Planet", "Gemstone", "Verdict", "Parashari Reason" })
                {
                    h.Cell().Background("#f1ece2").Padding(5).Text(title).FontSize(8).Bold();
                }
            });
            foreach (var g in audit.EnumerateArray())
            {
                var verdict = (g.GetProperty("verdict").GetString() ?? "").Replace("_", " ");
                table.Cell().BorderBottom(0.5f).BorderColor("#e4dccd").Padding(5).Text(g.GetProperty("planet").GetString()).Bold();
                table.Cell().BorderBottom(0.5f).BorderColor("#e4dccd").Padding(5).Text(g.GetProperty("gemstone").GetString());
                table.Cell().BorderBottom(0.5f).BorderColor("#e4dccd").Padding(5).Text(verdict).FontSize(8);
                table.Cell().BorderBottom(0.5f).BorderColor("#e4dccd").Padding(5).Text(g.GetProperty("reason").GetString()).FontSize(8);
            }
        });
    }
}
