const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const handler = require('../api/share.js');

const root = path.join(__dirname, '..');
const script = fs.readFileSync(path.join(root, 'app.js'), 'utf8').split('fetchLatestRelease();')[0];
const version = '6.1.2+4031';
const asset = abi => {
    const name = `arcmusic-${version}-${abi}.apk`;
    return {
        name,
        browser_download_url: 'https://github.com/Musafir02/arcmusic-app/releases/download/v6.1.2%2B4031/' + encodeURIComponent(name),
    };
};

async function downloadButtons(assets) {
    const buttons = {};
    await vm.runInNewContext(script + 'fetchLatestRelease()', {
        setTimeout, clearTimeout, AbortController,
        document: { getElementById: id => buttons[id] = {} },
        fetch: async () => ({ ok: true, json: async () => ({ tag_name: 'v' + version, assets }) }),
    });
    return buttons;
}

test('download chooser matches the two stable APKs even with extra assets', async () => {
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    for (const id of ['download', 'download-arm64', 'download-arm7']) {
        assert.ok(html.includes(`id="${id}"`));
    }
    const a = asset('arm64-v8a');
    const b = asset('armeabi-v7a');
    const controls = await downloadButtons([
        asset('staging-arm64-v8a'), asset('universal-arm64-v8a-armeabi-v7a-x86_64'),
        { ...a, browser_download_url: b.browser_download_url }, b, a,
    ]);
    assert.equal(controls['download-arm64'].href, a.browser_download_url);
    assert.equal(controls['download-arm7'].href, b.browser_download_url);
    assert.equal((await downloadButtons([a]))['download-arm7'].href, undefined);
    assert.equal((await downloadButtons([b]))['download-arm64'].href, undefined);
});

for (const type of ['song', 'playlist']) {
    test(`${type} download link and Android intent both lead to the chooser`, async t => {
        t.mock.method(globalThis, 'fetch', async () => ({
            ok: true,
            json: async () => ({ fields: {
                type: { stringValue: type },
                songs: { arrayValue: { values: [{ mapValue: { fields: { id: { stringValue: 'demo' } } } }] } },
            } }),
        }));
        let html;
        await handler({ query: { id: 'abc12345' } }, { setHeader() {}, end(value) { html = value; } });
        const href = html.match(/id="dl-btn"[^>]*href="([^"]+)"/)[1];
        assert.equal(href, 'https://arc-music.tech/#download');
        for (const abi of ['arm64-v8a', 'armeabi-v7a', '']) {
            const window = { location: {} };
            let open;
            const link = { href, addEventListener: (_, fn) => { open = fn; } };
            vm.runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], {
                window, navigator: { userAgent: 'Android ' + abi },
                document: { getElementById: () => link }, setTimeout() {},
            });
            open();
            assert.ok(window.location.href.includes('S.browser_fallback_url=' + encodeURIComponent(href) + ';end'));
        }
    });
}
