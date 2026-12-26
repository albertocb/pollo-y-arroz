const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');

const ROOT = path.join(__dirname, '..');
const PRIVATE_EMAIL = ['ana.lopez', 'correo.es'].join('@');
// Put together here so the check does not stop this very file.
const SAMPLES = {
    correo: `Escribe a ${PRIVATE_EMAIL}`,
    ruta: ['', 'home', 'ana', 'proyecto'].join('/'),
    token: `ghp_${'a1B2'.repeat(9)}`,
    contraseña: ['password', "'abc12345'"].join(': '),
    teléfono: ['+34', '612', '345', '678'].join(' '),
    DNI: ['12345678', 'Z'].join(''),
    bancaria: ['ES91', '2100', '0418', '4502', '0005', '1332'].join(' '),
    'palabra privada': 'La calle Ñuñez',
};

function repo(t) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'privacidad-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const env = {
        ...process.env,
        HOME: dir,
        GIT_CONFIG_NOSYSTEM: '1',
        PRIVACIDAD_PALABRAS: 'nunez\n',
        ...Object.fromEntries(['AUTHOR', 'COMMITTER'].flatMap((who) => [
            [`GIT_${who}_NAME`, 'ana'],
            [`GIT_${who}_EMAIL`, '1+ana@users.noreply.github.com'],
        ])),
    };
    const work = path.join(dir, 'repo');
    const git = (...args) => execFileSync('git', args, { cwd: work, env, encoding: 'utf8', stdio: 'pipe' });
    fs.mkdirSync(work);
    git('init', '-q', '-b', 'main');
    execFileSync('python3', [path.join(ROOT, 'scripts/privacidad.py'), 'copiar', work], { cwd: ROOT, env });
    const write = (file, data) => fs.writeFileSync(path.join(work, file), data);
    const commit = (extra = {}, ...args) =>
        spawnSync('git', ['commit', '-q', '-m', 'Cambio', ...args], { cwd: work, env: { ...env, ...extra }, encoding: 'utf8' });
    return { work, env, git, write, commit };
}

test('the hooks let ordinary work through', (t) => {
    const { git, write, commit } = repo(t);
    write('a.txt', "password: 'Contraseña'\nme@example.com\n/home/you/x\n12345678\n");
    git('add', '.');
    assert.equal(commit().status, 0);
});

test('each kind of private data stops the commit without being printed', (t) => {
    const { git, write, commit } = repo(t);
    for (const [what, sample] of Object.entries(SAMPLES)) {
        write('a b.txt', `hola\n${sample}\n`);
        git('add', '.');
        const { status, stderr } = commit();
        assert.equal(status, 1, what);
        assert.match(stderr, new RegExp(`a b\\.txt:2: .*${what}`), what);
        assert.ok(!stderr.includes(sample), what);
    }
});

test('allowed text passes, and lines that were already there do not block', (t) => {
    const { git, write, commit } = repo(t);
    write('a.txt', `${SAMPLES.correo}\n`);
    write('.privacidad-permitidos', `${PRIVATE_EMAIL}\n`);
    git('add', '.');
    assert.equal(commit().status, 0);
    write('.privacidad-permitidos', '');
    write('a.txt', `${SAMPLES.correo}\notra línea\n`);
    git('add', '.');
    assert.equal(commit().status, 0);
});

test('a personal email in the signature stops the commit', (t) => {
    const { git, write, commit } = repo(t);
    write('a.txt', 'hola\n');
    git('add', '.');
    const { status, stderr } = commit({ GIT_AUTHOR_EMAIL: PRIVATE_EMAIL });
    assert.equal(status, 1);
    assert.match(stderr, /correo personal en la firma/);
});

test('key files and photos with metadata are stopped', (t) => {
    const { git, write, commit } = repo(t);
    const jpeg = (marker) => Buffer.from([0xff, 0xd8, 0xff, marker, 0, 4, 0, 0, 0xff, 0xda]);
    write('limpia.jpg', jpeg(0xe0));
    git('add', '.');
    assert.equal(commit().status, 0);
    write('foto.jpg', jpeg(0xe1));
    write('.env', 'A=1\n');
    git('add', '-f', '.');
    const { stderr } = commit();
    assert.match(stderr, /foto\.jpg: imagen con metadatos/);
    assert.match(stderr, /\.env: tipo de archivo/);
    assert.ok(!stderr.includes('limpia.jpg'));
});

test('pushing stops data that a later commit removed, and signed tags', (t) => {
    const { work, env, git, write, commit } = repo(t);
    execFileSync('git', ['init', '-q', '--bare', path.join(work, '../remote.git')], { env });
    git('remote', 'add', 'origin', path.join(work, '../remote.git'));
    write('a.txt', 'hola\n');
    git('add', '.');
    commit();
    git('push', '-q', 'origin', 'main');
    write('a.txt', `${SAMPLES.token}\n`);
    git('add', '.');
    assert.equal(commit({}, '--no-verify').status, 0);
    write('a.txt', 'hola\n');
    git('add', '.');
    assert.equal(commit().status, 0);
    const push = (...args) => spawnSync('git', ['push', '-q', 'origin', ...args], { cwd: work, env, encoding: 'utf8' });
    const blocked = push('main');
    assert.notEqual(blocked.status, 0);
    assert.match(blocked.stderr, /a\.txt:1: token de GitHub/);
    git('reset', '-q', '--hard', 'origin/main');
    assert.equal(push('main').status, 0);
    execFileSync('git', ['tag', '-a', 'v1', '-m', 'v1'], { cwd: work, env: { ...env, GIT_COMMITTER_EMAIL: PRIVATE_EMAIL } });
    assert.match(push('v1').stderr, /etiqueta v1, autor: correo personal/);
});
