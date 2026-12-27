import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const dist = resolve('dist');
const read = name => readFileSync(resolve(dist, name), 'utf8');
const write = (name, value) => writeFileSync(resolve(dist, name), value);
const escape = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const portalPages = {
    handbook: ['employee-handbook.html', 'Employee Handbook', 'Employee rules, expectations and benefits.'],
    partners: ['partners.html', 'Business Partners', 'Partner businesses, discount tiers and external rosters.'],
    materials: ['materials-calculator.html', 'Materials Calculator', 'Calculate material purchase payouts using current rates.'],
    memberships: ['current-memberships.html', 'Current Memberships', 'Look up membership holders and their membership records.'],
    'work-logs': ['membership-work-logs.html', 'Membership Work Logs', 'Review logged repairs and services completed for members.'],
    shop: ['shop-information.html', 'Shop Information', 'Quick reference for daily workshop operations.'],
    flyers: ['flyers.html', 'Flyers', 'Browse promotional artwork, its intended use and shareable image links.']
};
const invoice = read('index.html'), portal = read('portal.html'), catalog = JSON.parse(read('catalog.json'));
for (const c of catalog.categories) {
    if (!/^[a-z0-9-]+$/.test(c.id)) throw Error('Invalid static category slug: ' + c.id);
    const name = escape(c.name);
    write('invoice-' + c.id + '.html', invoice.replace('<body>', '<body data-category="' + c.id + '">').replace('<title>RSC | Invoice Builder</title>', '<title>RSC | ' + name + '</title>').replace('<h1>Invoice Builder<span>.</span></h1>', '<h1 id="invoice-heading">' + name + '<span>.</span></h1>').replace('Select repairs, packages and upgrades to create an itemized invoice.', 'Select services to add to your current invoice.'));
}
for (const [key, [file, title, description]] of Object.entries(portalPages)) {
    write(file, portal.replace('<body>', '<body data-page="' + key + '">').replace('<title>RSC | Employee Portal</title>', '<title>RSC | ' + escape(title) + '</title>').replace('<h1 id="page-title"></h1>', '<h1 id="page-title">' + escape(title) + '.</h1>').replace('<p id="page-description"></p>', '<p id="page-description">' + escape(description) + '</p>').replace(new RegExp('(<a href="[^"]+" data-page="' + key + '")>'), '$1 class="active" aria-current="page">'));
}
