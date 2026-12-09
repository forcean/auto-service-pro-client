import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import {
  BellRing,
  ChevronRight,
  RefreshCw,
  Search,
  ShoppingCart,
  TriangleAlert,
} from 'lucide-angular';

import { RESPONSE } from '../../../shared/enum/response.enum';
import { EStockStatus } from '../../../shared/enum/stock.enum';
import { IStockListItem } from '../../../shared/interface/stock-management.interface';
import { StockManagementService } from '../../../shared/services/stock-management.service';
import { PermissionService } from '../../../shared/services/permission.service';

type StockNotificationFilter = 'ALL' | 'LOW_STOCK' | 'OUT_OF_STOCK';
type StockNotificationLevel = 'critical' | 'warning';

interface IStockNotification {
  id: string;
  type: Exclude<StockNotificationFilter, 'ALL'>;
  level: StockNotificationLevel;
  productId: string;
  productName: string;
  sku: string;
  title: string;
  message: string;
  occurredAt: string;
  available?: number;
  minStock?: number;
}

@Component({
  selector: 'app-stock-notifications',
  standalone: false,
  templateUrl: './stock-notifications.component.html',
  styleUrl: './stock-notifications.component.scss',
})
export class StockNotificationsComponent implements OnInit {
  readonly IconBell = BellRing;
  readonly IconAlert = TriangleAlert;
  readonly IconRefresh = RefreshCw;
  readonly IconSearch = Search;
  readonly IconCart = ShoppingCart;
  readonly IconChevron = ChevronRight;

  readonly filters: Array<{ value: StockNotificationFilter; label: string }> = [
    { value: 'ALL', label: 'ต้องเติมสต็อกทั้งหมด' },
    { value: 'OUT_OF_STOCK', label: 'หมดสต็อก' },
    { value: 'LOW_STOCK', label: 'ใกล้หมด' },
  ];

  notifications: IStockNotification[] = [];
  isLoading = true;
  errorMessage = '';
  keyword = '';
  activeFilter: StockNotificationFilter = 'ALL';
  readonly stockPageSize = 100;

  constructor(
    private readonly permissionService: PermissionService,
    private readonly router: Router,
    private readonly stockManagementService: StockManagementService,
  ) {}

  async ngOnInit(): Promise<void> {
    if (!(await this.permissionService.loadPage())) return;
    void this.loadNotifications();
  }

  get filteredNotifications(): IStockNotification[] {
    const keyword = this.keyword.trim().toLowerCase();
    return this.notifications.filter((notification) => {
      const matchesType = this.activeFilter === 'ALL' || notification.type === this.activeFilter;
      const matchesKeyword = !keyword || [
        notification.productName,
        notification.sku,
        notification.title,
        notification.message,
      ].some((value) => value.toLowerCase().includes(keyword));

      return matchesType && matchesKeyword;
    });
  }

  get lowStockCount(): number {
    return this.countNotifications('LOW_STOCK');
  }

  get outOfStockCount(): number {
    return this.countNotifications('OUT_OF_STOCK');
  }

  async loadNotifications(): Promise<void> {
    this.isLoading = true;
    this.errorMessage = '';

    try {
      const stocks = await this.loadAllAlertStocks();
      this.notifications = this.createLowStockNotifications(stocks)
        .sort((left, right) => +new Date(right.occurredAt) - +new Date(left.occurredAt));
    } catch (error) {
      console.error(error);
      this.errorMessage = 'ไม่สามารถเชื่อมต่อข้อมูลสต็อกได้ กรุณาลองใหม่อีกครั้ง';
      this.notifications = [];
    } finally {
      this.isLoading = false;
    }
  }

  selectFilter(filter: StockNotificationFilter): void {
    this.activeFilter = filter;
  }

  openProduct(notification: IStockNotification): void {
    const productIdentifier = notification.sku || notification.productId;
    if (!productIdentifier) return;
    void this.router.navigate(['/portal/product/detail', productIdentifier], {
      queryParams: { source: 'stock-notifications' },
    });
  }

  reorder(notification: IStockNotification): void {
    if (!notification.productId) return;
    void this.router.navigate(['/portal/stock/purchase-orders'], {
      queryParams: { productId: notification.productId, sku: notification.sku },
    });
  }

  notificationIcon(notification: IStockNotification): string {
    return notification.type === 'OUT_OF_STOCK' ? '!' : '↓';
  }

  typeLabel(type: IStockNotification['type']): string {
    return {
      LOW_STOCK: 'ใกล้หมด',
      OUT_OF_STOCK: 'หมดสต็อก',
    }[type];
  }

  /** Semantic badge tone for the notification type. */
  typeClass(type: IStockNotification['type']): string {
    return {
      LOW_STOCK: 'badge-warning',
      OUT_OF_STOCK: 'badge-danger',
    }[type];
  }

  trackByNotification(_: number, notification: IStockNotification): string {
    return notification.id;
  }

  private async loadAllAlertStocks(): Promise<IStockListItem[]> {
    const firstPage = await this.stockManagementService.getStocks({
      page: 1,
      limit: this.stockPageSize,
      alertOnly: true,
    });

    if (firstPage.resultCode !== RESPONSE.SUCCESS) {
      throw new Error('Cannot load stock list');
    }

    const firstResult = firstPage.resultData;
    const totalPages = Math.max(1, Number(firstResult.totalPages) || 1);
    const stocks = [...(firstResult.data ?? [])];

    for (let firstPageNo = 2; firstPageNo <= totalPages; firstPageNo += 5) {
      const pageNumbers = Array.from(
        { length: Math.min(5, totalPages - firstPageNo + 1) },
        (_, index) => firstPageNo + index,
      );
      const responses = await Promise.all(
        pageNumbers.map((page) => this.stockManagementService.getStocks({
          page,
          limit: this.stockPageSize,
          alertOnly: true,
        })),
      );

      for (const response of responses) {
        if (response.resultCode !== RESPONSE.SUCCESS) {
          throw new Error('Cannot load stock list');
        }
        stocks.push(...(response.resultData.data ?? []));
      }
    }

    return stocks;
  }

  private createLowStockNotifications(stocks: IStockListItem[]): IStockNotification[] {
    return stocks
      .filter((stock) => stock.status === EStockStatus.LOW || stock.status === EStockStatus.OUT)
      .map((stock) => {
        return {
          id: `low-stock-${stock.productId}`,
          type: stock.status === EStockStatus.OUT ? 'OUT_OF_STOCK' as const : 'LOW_STOCK' as const,
          level: stock.status === EStockStatus.OUT ? 'critical' as const : 'warning' as const,
          productId: stock.productId,
          productName: stock.productName || stock.sku || 'สินค้าไม่ระบุชื่อ',
          sku: stock.sku,
          title: stock.status === EStockStatus.OUT ? 'สินค้าหมดสต็อก' : 'สินค้าใกล้หมด',
          message: `คงเหลือ ${stock.available.toLocaleString()} ชิ้น จากระดับขั้นต่ำ ${stock.minStock.toLocaleString()} ชิ้น`,
          occurredAt: stock.updatedAt || stock.createdAt || '',
          available: stock.available,
          minStock: stock.minStock,
        };
      });
  }

  private countNotifications(type: IStockNotification['type']): number {
    return this.notifications.filter((notification) => notification.type === type).length;
  }
}
