/**
 * Copies Pavlov's List out of pavlovslist.com, which has no export.
 *
 * Paste this into the browser console on https://pavlovslist.com/ (the RL
 * environments table); it also fetches /robotics-data for the robotics
 * table. It prints the contents of scripts/companies/pavlov-list.json and
 * tries to put them on the clipboard. Save them over that file, then run
 * `npm run companies:sync`.
 *
 * One row per company:
 * [name, site, tags ("A|B"), city, other cities ("X, Y"), team background,
 *  benchmark names ("A, B"), benchmark links (space-separated)]
 *
 * `site` is the logo's file name (icons/mercor.com.png → mercor.com), or the
 * company link's host when there is no logo. If the list changes its markup,
 * fix the selectors here; the generator checks what comes out.
 */
(async () => {
    const parse = (doc) =>
        [...doc.querySelectorAll('table tbody tr')].map((tr) => {
            const td = [...tr.querySelectorAll('td')];
            const icon = td[0].querySelector('img')?.getAttribute('src') || '';
            const link = td[0].querySelector('a')?.getAttribute('href') || '';
            let site = icon.replace(/^icons\//, '').replace(/\.(png|svg|jpg|ico|webp)$/, '');
            if (!site && link) {
                try {
                    site = new URL(link).hostname.replace(/^www\./, '');
                } catch {
                    // Not an absolute link; the generator falls back to a benchmark link.
                }
            }
            return [
                td[0].textContent.trim(),
                site,
                td[1] ? [...td[1].querySelectorAll('.tag')].map((s) => s.textContent.trim()).join('|') : '',
                td[2].childNodes[0]?.textContent.trim() || '',
                td[2].querySelector('.loc-more')?.textContent.trim() || '',
                td[3]?.textContent.trim() ?? '',
                td[6]?.innerText.trim() || '',
                [...(td[6]?.querySelectorAll('a') || [])].map((a) => a.getAttribute('href')).join(' '),
            ];
        });

    const robotics = new DOMParser().parseFromString(await (await fetch('/robotics-data')).text(), 'text/html');
    const rows = (list) => list.map((r) => '    ' + JSON.stringify(r)).join(',\n');
    const rl = parse(document);
    const robo = parse(robotics);
    const text = `{\n  "rl": [\n${rows(rl)}\n  ],\n  "robo": [\n${rows(robo)}\n  ]\n}\n`;

    console.log(`Pavlov's List: ${rl.length} RL rows, ${robo.length} robotics rows`);
    try {
        await navigator.clipboard.writeText(text);
        console.log('Copied to the clipboard.');
    } catch {
        console.log('Copy the text below (clipboard needs the page focused):');
    }
    console.log(text);
})();
