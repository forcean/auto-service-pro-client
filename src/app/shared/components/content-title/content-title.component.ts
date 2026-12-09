import { Component, Input } from '@angular/core';

/** Page title (h1) in the design-system type scale. Prefer app-page-header for new screens. */
@Component({
  selector: 'app-content-title',
  standalone: false,
  templateUrl: './content-title.component.html',
})
export class ContentTitleComponent {
  @Input() title = 'Content Title';
  @Input() customClass = '';
}
