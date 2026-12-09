import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { SharedRoutingModule } from './shared-routing.module';
import { ProfileComponent } from './components/profile/profile.component';
import { MaskValueComponent } from './components/mask-value/mask-value.component';
import { StrongPasswordInputComponent } from './components/strong-password-input/strong-password-input.component';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { NgApexchartsModule } from 'ng-apexcharts';
import { AppShellModule } from './app-shell.module';
import { CustomOptionComponent } from './components/custom-option/custom-option.component';
import { CustomSelectComponent } from './components/custom-select/custom-select.component';
import { ResetPasswordModuleComponent } from './components/reset-password-modal/reset-password-modal.component';
import { ModalConditionComponent } from './components/modal-condition/modal-condition.component';
import { NumericDirective } from './directive/numeric.directive';
import { PreventSpaceDirective } from './directive/preventspace.directive';
import { TableUserManagementComponent } from './components/table-user-management/table-user-management.component';
import { PaginationComponent } from './components/pagination/pagination.component';
import { SearchUserManagementComponent } from './components/search-user-management/search-user-management.component';
import { ContentTitleComponent } from './components/content-title/content-title.component';
import { LazyLoadTableComponent } from './lazy-load/lazy-load-table/lazy-load-table.component';
import { ProductCardComponent } from './components/product-card/product-card.component';
import { ProductFilterComponent } from './components/product-filter/product-filter.component';
import { FileUploadComponent } from './components/file-upload/file-upload.component';
import { CustomCategoryOptionComponent } from './components/custom-category-option/custom-category-option.component';
import { CustomBrandOptionComponent } from './components/custom-brand-option/custom-brand-option.component';
import { VehicleCardComponent } from './components/vehicle-card/vehicle-card.component';
import { VehicleStepSelectorComponent } from './components/vehicle-step-selector/vehicle-step-selector.component';
import { VehicleCompatibilityComponent } from './components/vehicle-compatibility/vehicle-compatibility.component';
import { DecimalDirective } from './directive/app-decimal.directive';
import { PreventSpecialCharsDirective } from './directive/preventspecialchars.directive';
import { PriceDirective } from './directive/app-price.directive';
import { ProductFormComponent } from './components/product-form/product-form.component';
import { CustomSelectCategoryComponent } from './components/custom-select-category/custom-select-category.component';
import { SpecInputDirective } from './directive/spec-input.directive';
import { StockSearchComponent } from './components/stock-search/stock-search.component';
import { StockSummaryComponent } from './components/stock-summary/stock-summary.component';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  ArrowUp,
  ArrowUpFromDot,
  ArrowUpRight,
  BadgeInfo,
  Banknote,
  BellOff,
  BellRing,
  Box,
  Building2,
  Calendar,
  CalendarCheck,
  CalendarDays,
  Car,
  CarFront,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsDown,
  ChevronUp,
  CircleAlert,
  CircleCheck,
  CircleCheckBig,
  CircleOff,
  CirclePause,
  CircleX,
  ClipboardList,
  Clock,
  Clock3,
  CloudSun,
  Copy,
  Database,
  CreditCard,
  Download,
  Edit,
  ExternalLink,
  Eye,
  EyeOff,
  File,
  Files,
  FileSpreadsheet,
  FileText,
  FileType2,
  Filter,
  FolderOpen,
  FolderTree,
  Gauge,
  Handshake,
  History,
  Image,
  Inbox,
  Info,
  KeyRound,
  LayoutDashboard,
  List,
  ListChecks,
  LucideAngularModule,
  Mail,
  MapPin,
  MapPinOff,
  House,
  Menu,
  MessageSquarePlus,
  MoreHorizontal,
  Package,
  PackagePlus,
  Pencil,
  Phone,
  PlayCircle,
  Plus,
  Power,
  Printer,
  QrCode,
  Receipt,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Save,
  Search,
  Server,
  Settings,
  Settings2,
  Sheet,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  StickyNote,
  Tag,
  Tags,
  Trash2,
  TrendingUp,
  TriangleAlert,
  Truck,
  Upload,
  User,
  UserCog,
  UserPlus,
  Users,
  Wallet,
  WalletCards,
  WandSparkles,
  Wrench,
  X,
} from 'lucide-angular';
import { TableStockManagementComponent } from './components/table-stock-management/table-stock-management.component';
import { CustomSearchSelectComponent } from './components/custom-search-select/custom-search-select.component';
import { ReceiveStockModalComponent } from './components/receive-stock-modal/receive-stock-modal.component';
import { TableVehicleListComponent } from './components/table-vehicle-list/table-vehicle-list.component';
import { SearchVehicleComponent } from './components/search-vehicle/search-vehicle.component';
import { VehicleOverviewComponent } from './components/vehicle-overview/vehicle-overview.component';
import { TableVehicleServiceHistoryComponent } from './components/table-vehicle-service-history/table-vehicle-service-history.component';
import { VehicleWorkOrdersComponent } from './components/vehicle-work-orders/vehicle-work-orders.component';
import { VehicleDocumentsComponent } from './components/vehicle-documents/vehicle-documents.component';
import { ImageGalleryComponent } from './components/image-gallery/image-gallery.component';
import { ServiceHistoryPanelComponent } from './components/service-history-panel/service-history-panel.component';
import { ProvincePipe } from './pipes/province.pipe';
import { TimeAgoPipe } from './pipes/time-ago.pipe';
import { CreateWorkOrderModalComponent } from './components/create-work-order-modal/create-work-order-modal.component';
import { WorkOrderCardComponent } from './components/work-order-card/work-order-card.component';

import { TableQuotationListComponent } from './components/table-quotation-list/table-quotation-list.component';
import { TableTeamAssignmentComponent } from './components/table-team-assignment/table-team-assignment.component';
import { TaskEditModalComponent } from './components/task-edit-modal/task-edit-modal.component';
import { PartIssueModalComponent } from './components/part-issue-modal/part-issue-modal.component';
import { WorkOrderPaymentModalComponent } from './components/work-order-payment-modal/work-order-payment-modal.component';
import { PaymentCashFlowComponent } from './components/payment-cash-flow/payment-cash-flow.component';
import { AppointmentModalComponent } from './components/appointment-modal/appointment-modal.component';
import { InvoicePreviewCanvasComponent } from './components/invoice-preview-canvas/invoice-preview-canvas.component';
import { LicensePlateInputComponent } from './components/license-plate-input/license-plate-input.component';
import { ThemeSwitcherComponent } from './components/theme-switcher/theme-switcher.component';
import { PageHeaderComponent } from './components/page-header/page-header.component';
import { EmptyStateComponent } from './components/empty-state/empty-state.component';
import { StatusBadgeComponent } from './components/status-badge/status-badge.component';
import { SortHeaderComponent } from './components/sort-header/sort-header.component';

const components = [
  ProfileComponent,
  MaskValueComponent,
  StrongPasswordInputComponent,
  CustomOptionComponent,
  CustomSelectComponent,
  ResetPasswordModuleComponent,
  ModalConditionComponent,
  TableUserManagementComponent,
  PaginationComponent,
  SearchUserManagementComponent,
  ContentTitleComponent,
  LazyLoadTableComponent,
  ProductCardComponent,
  ProductFilterComponent,
  FileUploadComponent,
  CustomBrandOptionComponent,
  VehicleCardComponent,
  VehicleStepSelectorComponent,
  VehicleCompatibilityComponent,
  ProductFormComponent,
  CustomCategoryOptionComponent,
  CustomSelectCategoryComponent,
  StockSearchComponent,
  StockSummaryComponent,
  TableStockManagementComponent,
  CustomSearchSelectComponent,
  ReceiveStockModalComponent,
  TableVehicleListComponent,
  VehicleOverviewComponent,
  TableVehicleServiceHistoryComponent,
  VehicleWorkOrdersComponent,
  VehicleDocumentsComponent,
  ImageGalleryComponent,
  ServiceHistoryPanelComponent,
  CreateWorkOrderModalComponent,
  WorkOrderCardComponent,
  TableQuotationListComponent,
  TableTeamAssignmentComponent,
  TaskEditModalComponent,
  PartIssueModalComponent,
  WorkOrderPaymentModalComponent,
  PaymentCashFlowComponent,
  AppointmentModalComponent,
  InvoicePreviewCanvasComponent,
  LicensePlateInputComponent,
  ThemeSwitcherComponent,
  PageHeaderComponent,
  EmptyStateComponent,
  StatusBadgeComponent,
  SortHeaderComponent,
];

const directives = [
  NumericDirective,
  PreventSpaceDirective,
  DecimalDirective,
  PreventSpecialCharsDirective,
  PriceDirective,
  SpecInputDirective,
  SearchVehicleComponent,
];

@NgModule({
  declarations: [...components, ...directives],
  imports: [
    CommonModule,
    AppShellModule,
    SharedRoutingModule,
    FormsModule,
    ReactiveFormsModule,
    NgApexchartsModule,
    LucideAngularModule.pick({
      Activity,
      AlertCircle,
      AlertTriangle,
      Archive,
      ArrowDown,
      ArrowLeft,
      ArrowRight,
      ArrowRightLeft,
      ArrowUp,
      ArrowUpFromDot,
      ArrowUpRight,
      BadgeInfo,
      Banknote,
      BellOff,
      BellRing,
      Box,
      Building2,
      Calendar,
      CalendarCheck,
      CalendarDays,
      Car,
      CarFront,
      Check,
      CheckCircle2,
      ChevronDown,
      ChevronLeft,
      ChevronRight,
      ChevronsDown,
      ChevronUp,
      CircleAlert,
      CircleCheck,
      CircleCheckBig,
      CircleOff,
      CirclePause,
      CircleX,
      ClipboardList,
      Clock,
      Clock3,
      CloudSun,
      Copy,
      Database,
      CreditCard,
      Download,
      Edit,
      ExternalLink,
      Eye,
      EyeOff,
      File,
      Files,
      FileSpreadsheet,
      FileText,
      FileType2,
      Filter,
      FolderOpen,
      FolderTree,
      Gauge,
      Handshake,
      History,
      Image,
      Inbox,
      Info,
      KeyRound,
      LayoutDashboard,
      List,
      ListChecks,
      Mail,
      MapPin,
      MapPinOff,
      House,
      Menu,
      MessageSquarePlus,
      MoreHorizontal,
      Package,
      PackagePlus,
      Pencil,
      Phone,
      PlayCircle,
      Plus,
      Power,
      Printer,
      QrCode,
      Receipt,
      ReceiptText,
      RefreshCw,
      RotateCcw,
      RotateCw,
      Save,
      Search,
      Server,
      Settings,
      Settings2,
      Sheet,
      Shield,
      ShieldAlert,
      ShieldCheck,
      ShoppingCart,
      SlidersHorizontal,
      Sparkles,
      StickyNote,
      Tag,
      Tags,
      Trash2,
      TrendingUp,
      TriangleAlert,
      Truck,
      Upload,
      User,
      UserCog,
      UserPlus,
      Users,
      Wallet,
      WalletCards,
      WandSparkles,
      Wrench,
      X,
    }),
    ProvincePipe,
    TimeAgoPipe,
  ],
  exports: [...components, ...directives, AppShellModule, LucideAngularModule],
})
export class SharedModule {}
