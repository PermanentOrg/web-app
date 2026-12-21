import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LocnVOData } from '@models';
import { Coordinates } from '@shared/utilities/coordinates';
import { SidebarCoordinatesComponent } from './sidebar-coordinates.component';

const LISBON = { latitude: 38.70786, longitude: -9.400139 };
const LISBON_AS_SHOWN = '38.7079 N, 9.4001 W';

describe('SidebarCoordinatesComponent', () => {
	let fixture: ComponentFixture<SidebarCoordinatesComponent>;
	let changes: Array<Coordinates | null>;
	let mapRequests: number;

	const render = (location: LocnVOData | null, canEdit: boolean): void => {
		fixture.componentRef.setInput('location', location);
		fixture.componentRef.setInput('canEdit', canEdit);
		fixture.detectChanges();
	};

	const query = <T extends HTMLElement>(selector: string): T =>
		fixture.nativeElement.querySelector(selector);

	const click = (selector: string): void => {
		query<HTMLButtonElement>(selector).click();
		fixture.detectChanges();
	};

	const type = (text: string): void => {
		const input = query<HTMLInputElement>('.pr-sidebar-coordinates-input');
		input.value = text;
		input.dispatchEvent(new Event('input'));
		fixture.detectChanges();
	};

	const pressEnter = (): void => {
		query<HTMLFormElement>('.pr-sidebar-coordinates-editor').requestSubmit();
		fixture.detectChanges();
	};

	const pressEscape = (): void => {
		query('.pr-sidebar-coordinates-input').dispatchEvent(
			new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
		);
		fixture.detectChanges();
	};

	const isEditing = (): boolean =>
		query('.pr-sidebar-coordinates-editor') !== null;

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [SidebarCoordinatesComponent],
		}).compileComponents();

		fixture = TestBed.createComponent(SidebarCoordinatesComponent);
		changes = [];
		mapRequests = 0;
		fixture.componentInstance.coordinatesChange.subscribe((coordinates) =>
			changes.push(coordinates),
		);
		fixture.componentInstance.mapRequested.subscribe(() => (mapRequests += 1));
	});

	describe('when the location has coordinates', () => {
		it('should show them in decimal degrees', () => {
			render({ ...LISBON }, true);

			expect(query('.pr-sidebar-coordinates-value').textContent.trim()).toBe(
				LISBON_AS_SHOWN,
			);
		});

		it('should read coordinates stored as text', () => {
			render({ latitude: '38.70786', longitude: '-9.400139' }, true);

			expect(query('.pr-sidebar-coordinates-value')).not.toBeNull();
		});

		it('should give the editable row a name a screen reader can announce', () => {
			render({ ...LISBON }, true);

			expect(
				query('.pr-sidebar-coordinates-row-editable').getAttribute(
					'aria-label',
				),
			).toBe(`Edit coordinates: ${LISBON_AS_SHOWN}`);
		});

		it('should start editing from what is shown when the row is clicked', () => {
			render({ ...LISBON }, true);

			click('.pr-sidebar-coordinates-row-editable');

			expect(
				query<HTMLInputElement>('.pr-sidebar-coordinates-input').value,
			).toBe(LISBON_AS_SHOWN);
		});

		it('should still show them to someone who cannot edit', () => {
			render({ ...LISBON }, false);

			expect(query('.pr-sidebar-coordinates-value')).not.toBeNull();
			expect(query('.pr-sidebar-coordinates-row-editable')).toBeNull();
			expect(query('.pr-sidebar-coordinates-edit')).toBeNull();
		});
	});

	describe('when the location has no coordinates', () => {
		it('should invite an editor to add some', () => {
			render({ city: 'Lisbon' }, true);

			expect(query('pr-sidebar-add-prompt button').textContent.trim()).toBe(
				'Add coordinates…',
			);
		});

		it('should invite an editor to add some to an item with no location', () => {
			render(null, true);

			expect(query('pr-sidebar-add-prompt button')).not.toBeNull();
		});

		it('should start editing from an empty field', () => {
			render(null, true);

			click('pr-sidebar-add-prompt button');

			expect(
				query<HTMLInputElement>('.pr-sidebar-coordinates-input').value,
			).toBe('');
		});

		it('should show nothing to someone who cannot add any', () => {
			render({ city: 'Lisbon' }, false);

			expect(fixture.nativeElement.textContent.trim()).toBe('');
		});
	});

	describe('while editing', () => {
		beforeEach(() => {
			render(null, true);
			click('pr-sidebar-add-prompt button');
		});

		it('should put the cursor in the field', () => {
			expect(document.activeElement).toBe(
				query('.pr-sidebar-coordinates-input'),
			);
		});

		it('should stop editing when another item is selected', () => {
			type('38.70786, -9.400139');

			fixture.componentRef.setInput('itemId', 2);
			fixture.detectChanges();

			expect(isEditing()).toBe(false);
			expect(changes).toEqual([]);
		});

		it('should save coordinates it can read', () => {
			type('38.70786, -9.400139');
			pressEnter();

			expect(changes).toEqual([LISBON]);
			expect(isEditing()).toBeFalse();
		});

		it('should save from the submit button', () => {
			type('38.70786, -9.400139');
			click('.pr-sidebar-coordinates-submit');

			expect(changes).toEqual([LISBON]);
		});

		it('should refuse text it cannot read', () => {
			type('somewhere nice');

			expect(
				query<HTMLButtonElement>('.pr-sidebar-coordinates-submit').disabled,
			).toBeTrue();

			expect(
				query('.pr-sidebar-coordinates-editor').classList.contains('invalid'),
			).toBeTrue();

			pressEnter();

			expect(changes).toEqual([]);
			expect(isEditing()).toBeTrue();
		});

		it('should save nothing when cancelled', () => {
			type('38.70786, -9.400139');
			click('.pr-sidebar-coordinates-cancel');

			expect(changes).toEqual([]);
			expect(isEditing()).toBeFalse();
		});

		it('should save nothing when escaped', () => {
			type('38.70786, -9.400139');
			pressEscape();

			expect(changes).toEqual([]);
			expect(isEditing()).toBeFalse();
		});

		it('should save nothing when left empty', () => {
			pressEnter();

			expect(changes).toEqual([]);
			expect(isEditing()).toBeFalse();
		});

		it('should hand off to the map and stop editing', () => {
			click('.pr-sidebar-coordinates-map');

			expect(mapRequests).toBe(1);
			expect(isEditing()).toBeFalse();
		});
	});

	describe('while editing existing coordinates', () => {
		beforeEach(() => {
			render({ ...LISBON }, true);
			click('.pr-sidebar-coordinates-row-editable');
		});

		it('should save nothing when they are left as shown', () => {
			pressEnter();

			expect(changes).toEqual([]);
			expect(isEditing()).toBeFalse();
		});

		it('should clear them when the field is emptied', () => {
			type('');
			pressEnter();

			expect(changes).toEqual([null]);
		});
	});

	describe('with suggested coordinates', () => {
		let acceptances: number;
		let rejections: number;

		const suggest = (coordinates: Coordinates | null): void => {
			fixture.componentRef.setInput('suggestedCoordinates', coordinates);
			fixture.detectChanges();
		};

		const suggestion = (): HTMLElement =>
			query('.pr-sidebar-coordinates-suggestion');

		const suggestionText = (): string =>
			query('.pr-sidebar-coordinates-suggestion-value')
				.textContent.replace(/\s+/g, ' ')
				.trim();

		beforeEach(() => {
			acceptances = 0;
			rejections = 0;
			fixture.componentInstance.suggestionAccepted.subscribe(
				() => (acceptances += 1),
			);
			fixture.componentInstance.suggestionRejected.subscribe(
				() => (rejections += 1),
			);
		});

		it('should show the suggestion in place of the add prompt, written like saved coordinates', () => {
			render({ name: 'Palácio da Pena' }, true);
			suggest(LISBON);

			expect(
				query('.pr-sidebar-coordinates-suggestion-header').textContent.trim(),
			).toBe('Suggested:');

			expect(suggestionText()).toBe(LISBON_AS_SHOWN);
			expect(query('pr-sidebar-add-prompt')).toBeNull();
		});

		it('should ask to save the suggestion when it is accepted', () => {
			render({ name: 'Palácio da Pena' }, true);
			suggest(LISBON);

			click('.pr-sidebar-coordinates-accept');

			expect(acceptances).toBe(1);
			expect(rejections).toBe(0);
		});

		it('should ask to drop the suggestion when it is rejected', () => {
			render({ name: 'Palácio da Pena' }, true);
			suggest(LISBON);

			click('.pr-sidebar-coordinates-reject');

			expect(rejections).toBe(1);
			expect(acceptances).toBe(0);
		});

		it('should not suggest over coordinates that are already saved', () => {
			render({ ...LISBON }, true);
			suggest({ latitude: 29.7572, longitude: -95.3573 });

			expect(suggestion()).toBeNull();
			expect(query('.pr-sidebar-coordinates-value').textContent).toBe(
				LISBON_AS_SHOWN,
			);
		});

		it('should not suggest to someone who cannot edit', () => {
			render({ name: 'Palácio da Pena' }, false);
			suggest(LISBON);

			expect(suggestion()).toBeNull();
		});

		it('should go back to the add prompt once the suggestion is gone', () => {
			render({ name: 'Palácio da Pena' }, true);
			suggest(LISBON);

			suggest(null);

			expect(suggestion()).toBeNull();
			expect(query('pr-sidebar-add-prompt')).not.toBeNull();
		});
	});
});
