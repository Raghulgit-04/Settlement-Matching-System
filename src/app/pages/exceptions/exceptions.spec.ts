import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ExceptionsComponent } from './exceptions';

describe('Exceptions', () => {
  let component: ExceptionsComponent;
  let fixture: ComponentFixture<ExceptionsComponent>;

 beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ExceptionsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ExceptionsComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
