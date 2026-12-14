import {test,expect} from '@playwright/test';
test('desktop: movement, switching mode, pause and persisted settings',async({page})=>{
  // Software WebGL can take several seconds per canvas capture on the test runner.
  test.setTimeout(120000);
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('canvas[data-ready="1"]')).toBeVisible({timeout:20000});
  await page.screenshot({path:'test-results/oye-campus-desktop-fr.png'});
  await page.getByRole('button',{name:'Élan rapide'}).click();
  await expect(page.getByRole('button',{name:'Élan en recharge'})).toBeDisabled();
  await expect(page.getByRole('button',{name:'Élan rapide'})).toBeEnabled({timeout:5000});
  await page.getByRole('button',{name:'Paramètres'}).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByLabel('Réduire les animations').check();
  await page.getByRole('button',{name:'Vert sapin'}).click();
  await page.getByRole('button',{name:'Ébène'}).click();
  await page.getByRole('button',{name:'Tresses'}).click();
  await page.getByRole('button',{name:'Retour au campus'}).click();
  await page.waitForTimeout(400);
  const before=await page.locator('canvas[data-ready="1"]').screenshot();
  await page.keyboard.down('ArrowRight');await page.waitForTimeout(650);await page.keyboard.up('ArrowRight');await page.waitForTimeout(400);
  expect((await page.locator('canvas[data-ready="1"]').screenshot()).equals(before)).toBe(false);
  await page.getByRole('button',{name:'Paramètres'}).click();
  await page.getByRole('radio',{name:/Curseur guidé/}).check();
  await page.getByRole('button',{name:'Retour au campus'}).click();
  await expect(page.getByRole('button',{name:'Avancer',exact:true})).toHaveCount(0);
  const atRest=await page.locator('canvas[data-ready="1"]').screenshot();
  const bounds=(await page.locator('canvas[data-ready="1"]').boundingBox())!;
  // Aim at the open forecourt, below and left of the character.
  await page.mouse.click(bounds.width*.35,bounds.height*.55);
  await page.waitForTimeout(900);
  expect((await page.locator('canvas[data-ready="1"]').screenshot()).equals(atRest)).toBe(false);
  await page.getByRole('button',{name:'Paramètres'}).click();
  await page.waitForTimeout(200);
  // Mask the modal: keyboard focus outlines may change while the world is paused.
  const world=page.locator('canvas[data-ready="1"]');
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(undefined)))));
  const paused=await world.screenshot({mask:[page.getByRole('dialog')],animations:'disabled'});
  await page.keyboard.press('ArrowUp');await page.waitForTimeout(300);
  expect((await world.screenshot({mask:[page.getByRole('dialog')],animations:'disabled'})).equals(paused)).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await page.reload();await expect(page.locator('canvas[data-ready="1"]')).toBeVisible();
  await page.getByRole('button',{name:'Paramètres'}).click();
  await expect(page.getByRole('radio',{name:/Curseur guidé/})).toBeChecked();
  await expect(page.getByRole('button',{name:'Vert sapin'})).toHaveAttribute('aria-pressed','true');
  await expect(page.getByRole('button',{name:'Ébène'})).toHaveAttribute('aria-pressed','true');
  await expect(page.getByRole('button',{name:'Tresses'})).toHaveAttribute('aria-pressed','true');
  await page.getByRole('button',{name:'Retour au campus'}).click();
  const zones=page.getByRole('navigation',{name:/Niveaux et espaces/});
  await expect(zones.getByRole('button',{name:'Bibliothèque'})).toBeEnabled();
  await zones.getByRole('button',{name:'Préau'}).click();
  await expect(page.getByText('RDC · espace bleu')).toBeVisible();
  // A live WebGL frame can keep this button's box unsettled, so invoke the
  // control directly and assert the zone that follows.
  await zones.getByRole('button',{name:'Grande salle'}).evaluate(button=>{if(button instanceof HTMLButtonElement)button.click();});
  await expect(page.getByText('R+1 · salle de conférence')).toBeVisible();
  await expect(page.getByText(/Mission · étape 1/)).toBeVisible();
  expect(errors).toEqual([]);
});
test('mobile: usable settings and touch-to-move',async({browser})=>{
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const page=await context.newPage();await page.goto('http://127.0.0.1:3012/');await expect(page.locator('canvas[data-ready="1"]')).toBeVisible();
 await page.getByRole('button',{name:'Paramètres'}).tap();
 await page.getByRole('radio',{name:/Curseur guidé/}).check();
 await page.getByLabel('Réduire les animations').check();
 await page.getByRole('button',{name:'Retour au campus'}).tap();await page.waitForTimeout(300);
 const before=await page.locator('canvas[data-ready="1"]').screenshot();
 await page.touchscreen.tap(270,430);await page.waitForTimeout(900);
 expect((await page.locator('canvas[data-ready="1"]').screenshot()).equals(before)).toBe(false);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:'test-results/oye-campus-mobile.png'});await context.close();
});
test('village: four mini-games open and accept controls',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:/Mini-jeux/}).click();await expect(page.getByRole('heading',{name:/À toi de jouer/})).toBeVisible();
 await page.screenshot({path:'test-results/oye-arcade.png'});
 await page.getByRole('button',{name:/Éclats de Noël/}).click();
 await expect(page.getByRole('heading',{name:'Éclats de Noël'})).toBeVisible();
 await page.screenshot({path:'test-results/oye-match-three.png'});
 const cells=page.getByRole('gridcell');await expect(cells).toHaveCount(49);await cells.nth(0).click();await expect(cells.nth(0)).toHaveAttribute('aria-selected','true');
 await page.getByRole('button',{name:'Arcade'}).click();
 await page.getByRole('button',{name:/Lomé Ride/}).click();
 await expect(page.getByRole('heading',{name:'Lomé Ride'})).toBeVisible();await page.getByRole('button',{name:'Démarrer la moto'}).click();
 await page.getByRole('button',{name:'Voie de droite'}).click();await page.waitForTimeout(400);await page.screenshot({path:'test-results/oye-lome-ride.png'});
 await page.getByRole('button',{name:'Arcade'}).click();
 await page.getByRole('button',{name:/Mémoire des fêtes/}).click();await expect(page.getByRole('heading',{name:'Mémoire des fêtes'})).toBeVisible();await expect(page.getByRole('button',{name:'Carte cachée'})).toHaveCount(16);await page.getByRole('button',{name:'← Arcade',exact:true}).click();
 await page.getByRole('button',{name:/Pluie de cadeaux/}).click();await expect(page.getByRole('heading',{name:'Pluie de cadeaux'})).toBeVisible();await page.getByRole('button',{name:'Commencer'}).click();await page.getByRole('button',{name:'Déplacer le panier à droite'}).click();await page.getByRole('button',{name:'← Arcade',exact:true}).click();
 await page.getByRole('button',{name:'Fermer ×'}).click();await expect(page.locator('canvas[data-ready="1"]')).toBeVisible();
});
