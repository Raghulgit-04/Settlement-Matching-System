import { Component, OnInit, AfterViewInit, ViewChild, ChangeDetectorRef, Inject, PLATFORM_ID } from "@angular/core";
import { CommonModule, DatePipe, isPlatformBrowser } from "@angular/common";
import { Router, RouterModule } from "@angular/router";
import { TransactionService } from "../../../services/transaction";
import { FormGroup, FormControl, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatTabsModule } from '@angular/material/tabs';
import { MatTableModule, MatTableDataSource } from '@angular/material/table';
import { MatPaginatorModule, MatPaginator } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';

@Component({
  selector: "app-exceptions",
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    ReactiveFormsModule,
    FormsModule,
    MatButtonModule,
    MatMenuModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatTabsModule,
    MatTableModule,
    MatPaginatorModule,
    MatProgressSpinnerModule,
    MatTooltipModule
  ],
  templateUrl: "./exceptions.html",
  styleUrl: "./exceptions.css",
  providers: [DatePipe]
})
export class ExceptionsComponent implements OnInit, AfterViewInit {
  fromDate!: Date | null;
  toDate!: Date | null;
  searchText = "";
  activeTabIndex = 0;
  selectedSettlementId!: number | null;
  settlements: any[] = [];
  settlementDateMapping: Map<number, string> = new Map();
  selectedDateFilter: string = 'Today';
  financialYearOptions: string[] = [];
  selectedFinancialYear: string = '';
  activeCard: string = ''; // Initially no card selected

  // Date range constraints
  minDate: Date | null = null;
  maxDate: Date | null = null;

  range = new FormGroup({
    start: new FormControl<Date | null>(null),
    end: new FormControl<Date | null>(null),
  });

  summaryData: any = {
    invoiceExceptionNormalCount: 0,
    paymentExceptionNormalCount: 0,
    totalExceptionCount: 0,
    totalInvoiceExceptionCount: 0,
    totalPaymentExceptionCount: 0,
    invoiceNotAvailableCount: 0,
    paymentNotAvailableCount: 0,
    invoiceMissingButAmountMatchedCount: 0,
    magentoInvoiceExceptionCount: 0,
    digitalInvoiceExceptionCount: 0,
    magentoPaymentExceptionCount: 0,
    digitalPaymentExceptionCount: 0,
    totalSourceNotPushedToZohoCount: 0,
    totalSourceDigitalNotPushedToZohoCount: 0,
    totalMagentoNotPushedToZohoCount: 0,
    zbPresentAndSourceAbsentCount: 0,
    settlementNotMatchedInZohoCount: 0,
    settlementNotAvailableInZohoCount: 0,
    zohoInvoiceNotMatchedWithSettlementCount: 0,
    zohoInvoiceNotAvailableInSettlementCount: 0
  };

  originalData: any[] = [];
  allData: any[] = []; // Store all data including matched ones
  invoiceDuplicates: any[] = [];
  refDuplicates: any[] = [];
  filteredInvoiceDuplicates: any[] = [];
  filteredRefDuplicates: any[] = [];
  invoiceDuplicateCount: number = 0;
  refDuplicateCount: number = 0;
  showInvoiceTable: boolean = false;
  showRefTable: boolean = false;

  dataSource = new MatTableDataSource<any>([]);
  displayedColumns: string[] = ['type', 'reference', 'invoiceDate', 'status', 'amount', 'action'];
  loading: boolean = false;

  @ViewChild(MatPaginator) paginator!: MatPaginator;

  constructor(
    private router: Router,
    private transactionService: TransactionService,
    private datePipe: DatePipe,
    private cdr: ChangeDetectorRef,
    @Inject(PLATFORM_ID) private platformId: Object
  ) { }

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.fetchSettlements();
      this.calculateFinancialYears();

      this.range.valueChanges.subscribe(val => {
        if (val.start && val.end) {
          this.fromDate = val.start;
          this.toDate = val.end;
          this.fetchData();
        } else if (!val.start && !val.end) {
          this.fromDate = null;
          this.toDate = null;
          this.fetchData();
        }
      });

      // Initialize with default date range: Jan 1, 2026
      const customDate = new Date(2026, 0, 1);
      this.range.setValue({ start: customDate, end: customDate });
      this.selectedDateFilter = 'Custom';
    }
  }

  ngAfterViewInit() {
    this.dataSource.paginator = this.paginator;
  }

  calculateFinancialYears() {
    const today = new Date();
    const month = today.getMonth(); // 0-11
    const year = today.getFullYear();
    // Indian FY: April (3) to March
    const startYear = month >= 3 ? year : year - 1;
    const endYear = startYear + 1;

    const currentFY = `${startYear}-${endYear}`;
    const prevFY = `${startYear - 1}-${startYear}`;

    this.financialYearOptions = [currentFY, prevFY];
  }

  setFinancialYear(fy: string) {
    this.selectedFinancialYear = fy;

    if (!fy) {
      this.minDate = null;
      this.maxDate = null;
      this.range.reset();
      this.selectedDateFilter = 'Today';
      this.applyFilters();
      return;
    }

    const [startYear, endYear] = fy.split('-').map(Number);
    this.minDate = new Date(startYear, 3, 1); // April 1st
    this.maxDate = new Date(endYear, 2, 31);   // March 31st

    // Default to Custom date Jan 1, 2026 as per requirement
    const customDate = new Date(2026, 0, 1);
    this.range.setValue({ start: customDate, end: customDate });
    this.selectedDateFilter = 'Custom';
  }

  setDateFilter(type: string) {
    this.selectedDateFilter = type;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    let start: Date | null = null;
    let end: Date | null = null;

    switch (type) {
      case 'Today':
        start = today;
        end = today;
        break;
      case 'Last 7 days':
        start = new Date();
        start.setDate(today.getDate() - 6);
        end = today;
        break;
      case 'Last 30 days':
        start = new Date();
        start.setDate(today.getDate() - 29);
        end = today;
        break;
      case 'Custom':
        return;
    }

    if (start && end) {
      // Constrain to FY bounds if they exist
      if (this.minDate && this.maxDate) {
        if (start < this.minDate) start = new Date(this.minDate);
        if (end > this.maxDate) end = new Date(this.maxDate);
      }
      this.range.patchValue({ start, end });
    }
  }

  hasNoRecords(): boolean {
    return (this.summaryData?.totalExceptionCount || 0) === 0 &&
      (this.summaryData?.totalSourceNotPushedToZohoCount || 0) === 0 &&
      (this.summaryData?.zbPresentAndSourceAbsentCount || 0) === 0 &&
      (this.summaryData?.settlementNotMatchedInZohoCount || 0) === 0 &&
      (this.summaryData?.settlementNotAvailableInZohoCount || 0) === 0 &&
      (this.summaryData?.zohoInvoiceNotMatchedWithSettlementCount || 0) === 0 &&
      (this.summaryData?.zohoInvoiceNotAvailableInSettlementCount || 0) === 0;
  }

  fetchSettlements(): void {
    this.transactionService.getAllBrsCsv().subscribe({
      next: (res: any) => {
        if (res && res.length > 0) {
          this.settlements = res;
          this.processSettlementDates(res);
        } else if (res.data && Array.isArray(res.data)) {
          this.settlements = res.data;
          this.processSettlementDates(res.data);
        }
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Error fetching settlements', err)
    });
  }

  processSettlementDates(settlements: any[]) {
    this.settlementDateMapping.clear();
    settlements.forEach(s => {
      if (s.id && s.settlementDate) {
        this.settlementDateMapping.set(s.id, s.settlementDate);
      }
    });
  }

  setActiveCard(card: string) {
    this.activeCard = card;
    this.activeTabIndex = 0; // Reset tab
    this.applyFilters();
  }

  fetchData(): void {
    this.loading = true;
    this.transactionService.getInvoiceRecons().subscribe({
      next: (res: any) => {
        if (res) {
          const dataArray = res.data || res || [];
          this.allData = dataArray;

          // Normalize and filter for exceptions
          this.originalData = dataArray.map((item: any) => ({
            ...item,
            reference: item.invoiceNo || item.invoice_no || item.transactionReferenceNo || item.transactionRefNo || item.reference,
            invoiceDate: item.invoiceDate || item.invoice_date || item.date,
            amount: item.amount || item.total_amount || item.netAmount,
            status: item.status || (item.isMatched === 'Y' ? 'MATCHED' : 'EXCEPTION'),
            type: item.type || (item.invoiceNo ? 'INVOICE' : 'PAYMENT')
          })).filter((d: any) => (d.status || '').toUpperCase() !== 'MATCHED');

          // Update summary data for the UI cards
          this.summaryData.totalExceptionCount = this.originalData.length;
          this.summaryData.totalInvoiceExceptionCount = this.originalData.filter(d => (d.type || '').toUpperCase() === 'INVOICE').length;
          this.summaryData.totalPaymentExceptionCount = this.originalData.filter(d => (d.type || '').toUpperCase() === 'PAYMENT').length;

          // For the cards to show something, let's map generic counts
          this.summaryData.totalSourceNotPushedToZohoCount = this.summaryData.totalInvoiceExceptionCount;
          this.summaryData.settlementNotMatchedInZohoCount = this.summaryData.totalPaymentExceptionCount;

          this.originalData.sort((a, b) => {
            const dateA = a.invoiceDate ? new Date(a.invoiceDate).getTime() : 0;
            const dateB = b.invoiceDate ? new Date(b.invoiceDate).getTime() : 0;
            return dateB - dateA;
          });

          this.findDuplicates();
          this.applyFilters();
        }
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error fetching exceptions', err);
        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }

  findDuplicates(): void {
    const invoiceMap = new Map<string, any[]>();
    const refMap = new Map<string, any[]>();

    this.allData.forEach(item => {
      const invNo = item.invoiceNo || item.invoice_no;
      if (invNo) {
        if (!invoiceMap.has(invNo)) invoiceMap.set(invNo, []);
        invoiceMap.get(invNo)!.push(item);
      }

      const refNo = item.transactionReferenceNo || item.transactionRefNo;
      if (refNo) {
        if (!refMap.has(refNo)) refMap.set(refNo, []);
        refMap.get(refNo)!.push(item);
      }
    });

    const invRows: any[] = [];
    let invSetCount = 0;
    invoiceMap.forEach((group, key) => {
      if (group.length > 1) {
        // Only include if the status is not 'Multiple'
        const hasMultiple = group.some(item =>
          item.multipleTransaction === 'Y' ||
          (item.status && item.status.toUpperCase() === 'MULTIPLE')
        );

        if (!hasMultiple) {
          group.forEach(item => {
            invRows.push({ ...item, groupIndex: invSetCount });
          });
          invSetCount++;
        }
      }
    });

    const refRows: any[] = [];
    let refSetCount = 0;
    refMap.forEach((group, key) => {
      if (group.length > 1) {
        group.forEach(item => {
          refRows.push({ ...item, groupIndex: refSetCount });
        });
        refSetCount++;
      }
    });

    this.invoiceDuplicates = invRows;
    this.refDuplicates = refRows;
    this.invoiceDuplicateCount = invSetCount;
    this.refDuplicateCount = refSetCount;

    this.filterDuplicates();
  }

  filterDuplicates(): void {
    if (!this.searchText) {
      this.filteredInvoiceDuplicates = [...this.invoiceDuplicates];
      this.filteredRefDuplicates = [...this.refDuplicates];
    } else {
      const term = this.searchText.toLowerCase();
      const filterFn = (item: any) => {
        const inv = (item.invoiceNo || item.invoice_no || '').toLowerCase();
        const ref = (item.transactionReferenceNo || item.transactionRefNo || item.transaction_ref_no || item.transaction_no || '').toLowerCase();
        const date = (item.invoiceDate || item.invoice_date || '').toLowerCase();
        const amt = String(item.amount || item.total_amount || item.netAmount || '');
        return inv.includes(term) || ref.includes(term) || date.includes(term) || amt.includes(term);
      };
      this.filteredInvoiceDuplicates = this.invoiceDuplicates.filter(filterFn);
      this.filteredRefDuplicates = this.refDuplicates.filter(filterFn);
    }
  }

  onSettlementChange(settlementId: number | null) {
    this.selectedSettlementId = settlementId;
    if (settlementId && this.settlementDateMapping.has(settlementId)) {
      const dateStr = this.settlementDateMapping.get(settlementId);
      if (dateStr) {
        const date = new Date(dateStr);
        this.fromDate = date;
        this.toDate = date;
        this.selectedDateFilter = 'Custom';
      }
    }
    this.fetchData();
  }

  get invoiceTotal(): number {
    return this.summaryData.totalInvoiceExceptionCount || 0;
  }

  get paymentTotal(): number {
    return this.summaryData.totalPaymentExceptionCount || 0;
  }

  private getExceptionStatusText(element: any): string {
    if (element.status) return element.status.toUpperCase();
    const type = element.exceptionType || '';
    switch (type) {
      case 'MISSING_IN_ZOHO': return 'MISSING IN ZOHO';
      case 'AMOUNT_MISMATCH': return 'AMOUNT MISMATCH';
      case 'NOT_AVAILABLE_AMOUNT': return 'NOT AVAILABLE AMOUNT';
      case 'NOT_AVAILABLE': return 'NOT AVAILABLE';
      case 'SETTLED_NOT_PAID': return 'SETTLED NOT PAID';
      case 'PAID_NOT_SETTLED': return 'PAID NOT SETTLED';
      case 'SETTLED_NO_INVOICE': return 'SETTLED NO INVOICE';
      case 'MISSING_IN_MAGENTO': return 'MISSING IN MAGENTO';
      default: return 'EXCEPTION';
    }
  }

  onTabChange(index: number) {
    this.activeTabIndex = index;
    this.applyFilters();
  }

  getStatus(row: any): { text: string; type: string } {
    const statusText = this.getExceptionStatusText(row);
    const status = statusText.toUpperCase();
    if (status.includes('MISSING') || status.includes('NOT AVAILABLE')) {
      return { text: statusText, type: 'error' };
    }
    if (status.includes('MISMATCH') || status.includes('NOT SETTLED') || status.includes('UNMATCHED')) {
      return { text: statusText, type: 'warning' };
    }
    return { text: statusText || '--', type: 'info' };
  }

  applyFilters() {
    let data = [...this.originalData];

    if (this.activeCard === 'SOURCE') {
      data = data.filter(d => (d.type || '').toUpperCase() === 'SOURCE');
    } else if (this.activeCard === 'ZOHOBOOK') {
      data = data.filter(d => (d.type || '').toUpperCase() === 'ZOHOBOOK');
    } else if (this.activeCard === 'SETTLEMENT_TO_ZOHO') {
      data = data.filter(d => (d.type || '').toUpperCase() === 'SETTLEMENT');
    } else if (this.activeCard === 'ZOHO_TO_SETTLEMENT') {
      data = data.filter(d => (d.type || '').toUpperCase() === 'ZOHOBOOK BASED SETTLEMENT');
    } else if (this.activeCard === 'MIDDLEWARE') {
      if (this.activeTabIndex === 0) {
        data = data.filter((d) => (d.type || '').toUpperCase() === "INVOICE");
        data.sort((a, b) => {
          if (a.isInvoiceMissingMatched && !b.isInvoiceMissingMatched) return -1;
          if (!a.isInvoiceMissingMatched && b.isInvoiceMissingMatched) return 1;
          return 0;
        });
      } else if (this.activeTabIndex === 1) {
        data = data.filter((d) => (d.type || '').toUpperCase() === "PAYMENT");
        data.sort((a, b) => {
          const statusA = this.getExceptionStatusText(a).toUpperCase();
          const statusB = this.getExceptionStatusText(b).toUpperCase();
          if (statusA.includes('AMOUNT MISMATCH') && !statusB.includes('AMOUNT MISMATCH')) return -1;
          if (!statusA.includes('AMOUNT MISMATCH') && statusB.includes('AMOUNT MISMATCH')) return 1;
          return 0;
        });
      }
    } else {
      // If no card is selected, show no data in the main table
      data = [];
    }

    if (this.searchText) {
      const search = this.searchText.toLowerCase();
      data = data.filter(d =>
        (d.reference && d.reference.toLowerCase().includes(search)) ||
        (d.status && d.status.toLowerCase().includes(search)) ||
        (d.type && d.type.toLowerCase().includes(search))
      );
    }
    this.filterDuplicates();
    this.dataSource.data = data;
    if (this.paginator) {
      this.dataSource.paginator = this.paginator;
    }
    this.cdr.detectChanges();
  }

  getType(row: any): string {
    const type = (row.type || '').toUpperCase();
    return type.charAt(0) + type.slice(1).toLowerCase();
  }

  viewDetails(row: any) {
    const type = (row.type || '').toUpperCase();
    if (type === 'INVOICE') {
      this.router.navigate(['/brs/invoices']);
    } else {
      this.router.navigate(['/brs/payments']);
    }
  }

  clearFilters(): void {
    this.selectedFinancialYear = '';
    this.selectedSettlementId = null;
    this.searchText = '';
    this.activeCard = '';
    this.showInvoiceTable = false;
    this.showRefTable = false;
    const customDate = new Date(2026, 0, 1);
    this.range.setValue({ start: customDate, end: customDate });
    this.selectedDateFilter = 'Custom';
    this.applyFilters();
  }
}
