import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SidebarAddPromptComponent } from './sidebar-add-prompt.component';

describe('SidebarAddPromptComponent', () => {
	let fixture: ComponentFixture<SidebarAddPromptComponent>;

	const button = (): HTMLButtonElement =>
		fixture.nativeElement.querySelector('button');

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [SidebarAddPromptComponent],
		}).compileComponents();

		fixture = TestBed.createComponent(SidebarAddPromptComponent);
		fixture.componentRef.setInput('label', 'Add coordinates…');
		fixture.detectChanges();
	});

	it('should invite the user with its label', () => {
		expect(button().textContent.trim()).toBe('Add coordinates…');
	});

	it('should ask to add when clicked', () => {
		let adds = 0;
		fixture.componentInstance.add.subscribe(() => (adds += 1));

		button().click();

		expect(adds).toBe(1);
	});
});
