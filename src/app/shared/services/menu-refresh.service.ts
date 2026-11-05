import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

/** Lets pages request a fresh navigation menu when the active permissions change. */
@Injectable({ providedIn: 'root' })
export class MenuRefreshService {
  private readonly refreshSubject = new Subject<void>();

  readonly refresh$ = this.refreshSubject.asObservable();

  requestRefresh(): void {
    this.refreshSubject.next();
  }
}
