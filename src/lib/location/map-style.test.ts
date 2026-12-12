import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('Soft diorama outlet map', () => {
	const style = JSON.parse(readFileSync('static/maps/zatiaras.json', 'utf8'));
	it('avoids jagged 3D building rubble while keeping soft atmospheric horizon sky', () => {
		expect(style.layers.some((layer: { type: string }) => layer.type === 'fill-extrusion')).toBe(
			false
		);
		expect(style.sky?.['sky-color']).toBe('#f9cde3');
		expect(typeof style.sprite).toBe('string');
		expect(JSON.stringify(style)).not.toContain('buildings:');
	});
	it('uses homepage cream with silky Zatiaras brand road, park, and water palette', () => {
		const homepage = readFileSync('src/lib/home/home.css', 'utf8').toLowerCase();
		const cream = homepage.match(/--cream:\s*(#[0-9a-f]{6})/)?.[1];
		expect(cream).toBeDefined();
		expect(
			style.layers.find((layer: { id: string }) => layer.id === 'background').paint[
				'background-color'
			]
		).toBe(cream);
		expect(
			style.layers.find((layer: { id: string }) => layer.id === 'highway_major_inner').paint[
				'line-color'
			]
		).toBe('#f8b7d6');
		expect(
			style.layers.find((layer: { id: string }) => layer.id === 'highway_major_casing').paint[
				'line-color'
			]
		).toBe('#d95d98');
		expect(
			style.layers.find((layer: { id: string }) => layer.id === 'park').paint['fill-color']
		).toBe('#d5ec9f');
		expect(
			style.layers.find((layer: { id: string }) => layer.id === 'water').paint['fill-color']
		).toBe('#b3e0d5');
		expect(JSON.stringify(style.layers)).not.toContain('#ff1081');
	});
	it('highlights only major OpenMapTiles landmark zones and patokan POIs', () => {
		const campus = style.layers.find((layer: { id: string }) => layer.id === 'landuse_campus');
		const major = style.layers.find((layer: { id: string }) => layer.id === 'landmark-major');
		const local = style.layers.find((layer: { id: string }) => layer.id === 'landmark-local');
		expect(campus?.['source-layer']).toBe('landuse');
		expect(major?.['source-layer']).toBe('poi');
		expect(local).toBeUndefined();
	});
	it('keeps provider geography and required attribution', () => {
		expect(style.sources.openmaptiles.url).toBe('https://tiles.openfreemap.org/planet');
		for (const name of ['OpenStreetMap', 'OpenMapTiles', 'Positron'])
			expect(style.sources.openmaptiles.attribution).toContain(name);
		expect(
			style.layers.some(
				(layer: { 'source-layer': string }) => layer['source-layer'] === 'transportation'
			)
		).toBe(true);
	});
});
