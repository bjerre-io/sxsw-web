// The band's little scene: the otter takes the armadillo's headphones, and brings them back.
import { expect, signIn, test } from './helpers.js';

test('the otter is off with the headphones, and brings them back', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	await page.addInitScript(() => sessionStorage.setItem('otter', '1')); // not by itself here
	await signIn(page);
	const otter = page.getByRole('button', { name: 'Tease the otter' });
	const worn = otter.locator('.otter circle[r="20"]'); // the two cups
	await expect(worn).toHaveCount(0);
	await otter.click();
	await otter.click(); // while it is under way: nothing more
	await expect(page.getByText('?!')).toBeVisible();
	await expect(worn).toHaveCount(2);
	await expect(otter.locator('.home')).toHaveCount(1);
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

	// Without motion it just has them, or not.
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await otter.click();
	await expect(worn).toHaveCount(0);
	expect(errors).toEqual([]);
});
