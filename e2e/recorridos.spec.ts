import { expect, test, type Browser, type Page } from '@playwright/test';
import { as, withHeldSeat } from './helpers';

test('alta: una persona nueva la pide, una gestora la aprueba y entra con su nivel', async ({ browser }) => {
  const nueva = await as(browser, 99, '/alta');
  await nueva.getByLabel('Nombre', { exact: true }).fill('Noa');
  await nueva.getByLabel('Apellidos').fill('Recorrido');
  await nueva.getByRole('radio', { name: 'Mujer' }).check();
  for (const box of await nueva.getByRole('checkbox').all()) await box.check();
  await nueva.getByRole('button', { name: 'Enviar solicitud' }).click();
  await expect(nueva.getByRole('heading', { name: 'Solicitud enviada' })).toBeVisible();

  const gestora = await as(browser, 5, '/app/admin?seccion=altas');
  await gestora.getByRole('button', { name: /Aprobar a Noa Recorrido/ }).click();
  await expect(gestora.getByRole('button', { name: /Aprobar a Noa Recorrido/ })).toHaveCount(0);

  await nueva.goto('/nivel');
  for (let i = 0; i < 5; i += 1) {
    await nueva.locator(`input[name="pregunta-${i + 1}"]`).nth(1).check();
    await nueva.getByRole('button', { name: 'Siguiente' }).click();
  }
  await nueva.locator('button.boton-principal').click();
  await nueva.goto('/app/perfil');
  await expect(nueva.getByText('Noa Recorrido')).toBeVisible();
});

test('partido: se crea, otra persona se une y guarda plaza a su pareja, que acepta', async ({ browser }) => {
  const ana = await as(browser, 3, '/app/quiero');
  await ana.getByRole('radio', { name: '21:00' }).first().check();
  await ana.getByRole('button', { name: 'Proponer el partido' }).first().click();
  await expect(ana).toHaveURL(/\/app\/partidos\/[0-9a-f-]{36}/);
  const path = new URL(ana.url()).pathname;
  await expect(ana.getByText('Hay plazas guardadas.')).toBeVisible();

  // La app elige a tres de quienes buscaban ese día: basta con que una la encuentre en su campana y acepte.
  const invitada = await withHeldSeat(browser, [2, 4, 5, 6, 7, 8]);
  await expect(invitada).toHaveURL(new RegExp(path));
  await invitada.getByRole('button', { name: 'Unirme al partido' }).click();
  await invitada.getByRole('dialog').getByRole('button', { name: 'Unirme' }).click();
  await expect(invitada.getByRole('dialog')).toBeHidden();
  await expect(invitada.getByText('Añadir al calendario')).toBeVisible();
});

test('pareja: entra quien se une y la otra persona recibe su plaza', async ({ browser }) => {
  const day = new Date(Date.now() + 5 * 24 * 3_600_000).toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });
  const luis = await as(browser, 4, `/app?dia=${day}&todos=1`);
  await luis.getByRole('main').getByRole('link', { name: /Ana P/ }).first().click();
  // Desde la lista, la ficha se abre con la hoja de unirse.
  const sheet = luis.getByRole('dialog');
  const pareja = sheet.getByLabel(/¿Vienes con alguien\?/);
  if (!(await pareja.isVisible())) await sheet.getByRole('radio', { name: /pareja vacía/ }).check();
  await pareja.selectOption({ label: 'Marta R.' });
  await sheet.getByRole('button', { name: 'Unirme' }).click();
  await expect(sheet).toBeHidden();
  const marta = await as(browser, 1, new URL(luis.url()).pathname);
  await expect(marta.getByText('Tienes plaza')).toBeVisible();
  await expect(marta.getByText('Luis V. te guarda esta plaza.')).toBeVisible();
  await marta.getByRole('button', { name: 'Unirme al partido' }).click();
  await expect(marta.getByRole('dialog').getByRole('radio', { name: 'Con Luis V' })).toBeChecked();
});

test('pista: quien la reserva apunta el número y lo ven los demás', async ({ browser }) => {
  const carmen = await as(browser, 5, '/app/mis-partidos');
  await carmen.getByRole('link', { name: 'Reservar la pista' }).first().click();
  await carmen.getByRole('button', { name: /Apuntar pista/ }).first().click();
  const sheet = carmen.getByRole('dialog');
  await sheet.getByRole('radio', { name: '3', exact: true }).check();
  await sheet.locator('button.boton-principal').click();
  await expect(sheet).toBeHidden();
  const pablo = await as(browser, 6, new URL(carmen.url()).pathname);
  await expect(pablo.getByText(/Pista 3/).first()).toBeVisible();
});

test('resultado: se apunta, la otra pareja confirma y cambia el nivel', async ({ browser }) => {
  const sergio = await as(browser, 13, '/app/mis-partidos');
  await sergio.getByRole('link', { name: /Apunta el resultado/ }).first().click();
  await sergio.getByRole('link', { name: 'Apuntar resultado' }).click();
  const fields = sergio.getByLabel(/^Juegos, set/);
  for (const [i, v] of ['6', '4', '6', '3'].entries()) await fields.nth(i).fill(v);
  await sergio.getByRole('button', { name: 'Enviar resultado' }).click();
  await expect(sergio).toHaveURL(/\/app\/partidos\/[0-9a-f-]{36}(\?|$)/);

  const hugo = await as(browser, 17, new URL(sergio.url()).pathname);
  await hugo.getByRole('button', { name: 'Confirmar resultado' }).click();
  await expect(hugo.getByText('Cambio de nivel')).toBeVisible();
  await expect(hugo.getByText(/Perdisteis contra una pareja/)).toBeVisible();
});

test('condiciones: quien organiza las cambia y nadie pierde su plaza', async ({ browser }) => {
  const jaime = await as(browser, 2, '/app/mis-partidos');
  await jaime.getByRole('main').getByRole('link', { name: /10:30/ }).first().click();
  await jaime.getByText('Gestionar partido').click();
  await jaime.getByRole('button', { name: 'Cambiar las condiciones' }).click();
  const sheet = jaime.getByRole('dialog');
  await sheet.getByRole('radio', { name: /^Masculino/ }).check();
  await sheet.getByRole('radio', { name: 'Amistoso', exact: true }).check();
  await sheet.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(sheet).toBeHidden();
  await expect(jaime.getByText(/Masculino · Amistoso · Tú organizas/)).toBeVisible();
  await expect(jaime.getByRole('main')).toContainText('Raúl B');

  // El enlace de quien juega deja entrar a una mujer; quien solo mira la ficha no puede darse ese pase.
  const shared = await jaime.getByRole('link', { name: /WhatsApp/ }).first().getAttribute('href');
  const pass = /\/p\/[\w-]+/.exec(decodeURIComponent(shared ?? ''))?.[0] ?? '';
  const irene = await as(browser, 20, new URL(jaime.url()).pathname);
  await expect(irene.getByText('Es un partido masculino.')).toBeVisible();
  const plain = await irene.getByRole('link', { name: /WhatsApp/ }).first().getAttribute('href');
  expect(decodeURIComponent(plain ?? '')).not.toContain(pass);
  // Sin sesión, los dos enlaces enseñan la pista con la plaza libre y ningún nombre.
  for (const path of [pass, /\/p\/[\w-]+/.exec(decodeURIComponent(plain ?? ''))?.[0] ?? '']) {
    const page = await (await fetch(new URL(path, jaime.url()))).text();
    const image = /property="og:image" content="([^"]+)"/.exec(page)?.[1] ?? '';
    expect(page).toContain('a las 10:30 · Falta');
    expect(page).not.toContain('Raúl');
    const picture = await fetch(new URL(new URL(image).pathname, jaime.url()));
    expect([picture.status, picture.headers.get('content-type')]).toEqual([200, 'image/png']);
  }
  await irene.goto(/\/p\/[\w-]+/.exec(decodeURIComponent(plain ?? ''))?.[0] ?? '');
  await expect(irene.getByText('Es un partido masculino.')).toBeVisible();
  await irene.goto(pass);
  await irene.getByRole('button', { name: 'Unirme al partido' }).click();
  await expect(irene.getByRole('dialog')).toContainText('puedes entrar igualmente');
  await irene.getByRole('dialog').getByRole('button', { name: 'Unirme' }).click();
  await expect(irene.getByText('Añadir al calendario')).toBeVisible();
});

test('posiciones: con el partido completo, un jugador cambia las parejas y los demás lo ven', async ({ browser }) => {
  const pablo = await as(browser, 6, '/app/mis-partidos');
  await pablo.getByRole('main').getByRole('link', { name: /18:00/ }).first().click();
  await pablo.getByRole('button', { name: 'Cambiar las posiciones' }).click();
  const sheet = pablo.getByRole('dialog');
  await expect(sheet.getByRole('button', { name: 'Guardar posiciones' })).toBeDisabled();
  await sheet.getByRole('button', { name: /^Tú, plaza 3/ }).click();
  await sheet.getByRole('button', { name: /^Diego.*plaza 2/ }).click();
  await sheet.getByRole('button', { name: 'Guardar posiciones' }).click();
  await expect(sheet).toBeHidden();
  const diego = await as(browser, 8, '/app/avisos');
  await expect(diego.getByText(/Pablo N\. ha cambiado las parejas/)).toBeVisible();
});

test('repetir: obliga a elegir día, invita solo a quien se marca y no arrastra la pista', async ({ browser }) => {
  const marta = await as(browser, 1, '/app/mis-partidos');
  await marta.getByRole('link', { name: /Con .*contra|Con / }).last().click();
  await marta.getByRole('link', { name: 'Repetir partido' }).click();
  const create = marta.getByRole('button', { name: /Crear e invitar a 3/ });
  await create.click();
  await expect(marta.getByText('Elige un día.')).toBeVisible();
  // El último de la tira: nadie juega aún tan lejos.
  await marta.getByRole('group', { name: 'Elige el día' }).getByRole('radio').last().check({ force: true });
  await marta.getByRole('checkbox').first().uncheck();
  await marta.getByRole('button', { name: /Crear e invitar a 2/ }).click();
  await expect(marta).toHaveURL(/\/app\/partidos\/[0-9a-f-]{36}/);
  await expect(marta.getByText('Falta pista').first()).toBeVisible();
  await expect(marta.getByText('Faltan 3 jugadores').first()).toBeVisible();
});

/** Crea un partido para el último día de la tira, cuando en la muestra nadie juega todavía. */
async function create(browser: Browser, person: number, time: string, patch: RegExp, button: string): Promise<Page> {
  const page = await as(browser, person, '/app/partidos/nuevo');
  await page.getByRole('group', { name: /^Día/ }).getByRole('radio').last().check({ force: true });
  await page.getByRole('radio', { name: time }).check({ force: true });
  await page.getByRole('radio', { name: patch }).check({ force: true });
  await page.getByRole('button', { name: button }).click();
  await expect(page).toHaveURL(/\/app\/partidos\/[0-9a-f-]{36}/);
  return page;
}
async function takeSeat(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Unirme al partido' }).click();
  await page.getByRole('dialog').locator('button.boton-principal').click();
}

test('última plaza: quien llega tarde con la página abierta se entera y puede esperar', async ({ browser }) => {
  const clara = await create(browser, 18, '09:00', /Cualquiera/, 'Publicar partido');
  const path = new URL(clara.url()).pathname;
  for (const person of [12, 14]) {
    const page = await as(browser, person, path);
    await takeSeat(page);
    await expect(page.getByRole('dialog')).toBeHidden();
  }
  const [first, late] = [await as(browser, 15, path), await as(browser, 16, path)];
  await expect(late.getByRole('button', { name: 'Unirme al partido' })).toBeVisible();
  await takeSeat(first);
  await expect(first.getByText('Grupo completo').first()).toBeVisible();
  // La página de `late` se cargó cuando aún quedaba una plaza.
  await takeSeat(late);
  await expect(late.getByText(/Está completo/).first()).toBeVisible();
  await expect(late.getByRole('button', { name: /lista de espera/ })).toBeVisible();
});

test('invitación: quien aún no tiene acceso la conserva y un partido privado no enseña nada fuera', async ({ browser, request }) => {
  const hugo = await create(browser, 17, '21:00', /Privado/, 'Crear partido privado');
  const link = await hugo.getByRole('link', { name: /WhatsApp/ }).first().getAttribute('href');
  const code = /\/p\/([\w-]+)/.exec(decodeURIComponent(link ?? ''))?.[1];
  const html = await (await request.get(`/p/${code}`, { headers: { 'user-agent': 'WhatsApp/2.0' } })).text();
  expect(html).not.toContain('21:00');
  const nuria = await as(browser, 41, `/p/${code}`);
  await expect(nuria.getByText(/Cuando te aprueben, verás el partido/)).toBeVisible();
  expect(await nuria.evaluate(() => localStorage.getItem('invitacion-pendiente'))).toContain(String(code));
});
