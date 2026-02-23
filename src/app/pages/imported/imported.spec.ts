import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ImportedComponent } from './imported';

describe('ImportedComponent', () => {
  let component: ImportedComponent;
  let fixture: ComponentFixture<ImportedComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ImportedComponent]
    })
      .compileComponents();

    fixture = TestBed.createComponent(ImportedComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});


