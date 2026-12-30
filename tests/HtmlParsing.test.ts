import { load } from "cheerio";

it("keeps the HTML selectors and serialization used by the translation provider", () => {
    const html = load('<main><div class="result-container">L’été &amp; la mer</div><p lang="fr"><b>Maison</b></p></main>');
    expect(html(".result-container").text()).toBe("L’été & la mer");
    expect(html("main > p[lang=fr] b:first-child").text()).toBe("Maison");
    expect(html("div").next().html()).toBe("<b>Maison</b>");
    expect(html("p").parent().find("div, p").length).toBe(2);
});
