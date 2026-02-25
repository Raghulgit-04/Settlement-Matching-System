import { Component, OnInit, Inject, PLATFORM_ID, ChangeDetectorRef } from '@angular/core';
import { CommonModule, DecimalPipe, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { TransactionService } from '../../../services/transaction';
import * as XLSX from 'xlsx';

@Component({
  selector: 'app-duplicates',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, DecimalPipe],
  templateUrl: './duplicates.html',
  styleUrl: './duplicates.css'
})
export class DuplicatesComponent implements OnInit {

  allData: any[] = [];
  invoiceDuplicates: any[] = [];
  refDuplicates: any[] = [];
  filteredInvoiceDuplicates: any[] = [];
  filteredRefDuplicates: any[] = [];
  invoiceDuplicateCount: number = 0;
  refDuplicateCount: number = 0;
  searchTerm: string = '';
  isLoading: boolean = true;
  errorMessage: string = '';
  showInvoiceTable: boolean = false;
  showRefTable: boolean = false;

  constructor(
    private service: TransactionService,
    @Inject(PLATFORM_ID) private platformId: Object,
    private cdr: ChangeDetectorRef
  ) { }

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.loadData();
    }
  }

  loadData(): void {
    this.isLoading = true;
    this.errorMessage = '';
    this.service.getInvoiceRecons().subscribe({
      next: (data: any) => {
        console.log('Received data for duplicates:', data);

        // Handle different API response formats
        if (Array.isArray(data)) {
          this.allData = data;
        } else if (data && typeof data === 'object') {
          // Check common wrapper properties
          this.allData = data.data || data.records || data.content || (Array.isArray(data) ? data : []);

          // If it's still not an array, maybe the object itself IS the data (less likely for this endpoint)
          if (!Array.isArray(this.allData)) {
            this.allData = [];
            console.warn('API response is not an array and no common data property found:', data);
          }
        } else {
          this.allData = [];
        }

        this.findDuplicates();
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error loading data:', err);
        this.errorMessage = 'Failed to load data from server. Please check your connection or try again later.';
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  findDuplicates(): void {
    const invoiceMap = new Map<string, any[]>();
    const refMap = new Map<string, any[]>();

    this.allData.forEach(item => {
      // 1. Group by Invoice No
      const invNo = item.invoiceNo || item.invoice_no;
      if (invNo) {
        if (!invoiceMap.has(invNo)) invoiceMap.set(invNo, []);
        invoiceMap.get(invNo)!.push(item);
      }

      // 2. Group by Transaction Reference No (The UTR)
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
        group.forEach(item => {
          invRows.push({ ...item, groupIndex: invSetCount });
        });
        invSetCount++;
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

    this.filteredInvoiceDuplicates = [...this.invoiceDuplicates];
    this.filteredRefDuplicates = [...this.refDuplicates];

    this.cdr.detectChanges();
  }

  filterDuplicates(): void {
    if (!this.searchTerm) {
      this.filteredInvoiceDuplicates = [...this.invoiceDuplicates];
      this.filteredRefDuplicates = [...this.refDuplicates];
    } else {
      const term = this.searchTerm.toLowerCase();

      const filterFn = (item: any) => {
        const inv = (item.invoiceNo || item.invoice_no || '').toLowerCase();
        const ref = (item.transactionReferenceNo || item.transactionRefNo || item.transaction_ref_no || item.transaction_no || '').toLowerCase();
        const utr = (item.utrNo || item.utr_no || item.paymentTransactionIdentifier || '').toLowerCase();
        const date = (item.invoiceDate || item.invoice_date || '').toLowerCase();
        const amt = String(item.amount || item.total_amount || item.netAmount || '');

        return inv.includes(term) || ref.includes(term) || utr.includes(term) || date.includes(term) || amt.includes(term);
      };

      this.filteredInvoiceDuplicates = this.invoiceDuplicates.filter(filterFn);
      this.filteredRefDuplicates = this.refDuplicates.filter(filterFn);
    }
  }

  exportDuplicates(): void {
    if (this.invoiceDuplicates.length === 0 && this.refDuplicates.length === 0) {
      alert('No duplicate data to export');
      return;
    }

    const wb: XLSX.WorkBook = XLSX.utils.book_new();

    if (this.invoiceDuplicates.length > 0) {
      const wsInv: XLSX.WorkSheet = XLSX.utils.json_to_sheet(this.invoiceDuplicates);
      XLSX.utils.book_append_sheet(wb, wsInv, 'Invoice_Duplicates');
    }

    if (this.refDuplicates.length > 0) {
      const wsRef: XLSX.WorkSheet = XLSX.utils.json_to_sheet(this.refDuplicates);
      XLSX.utils.book_append_sheet(wb, wsRef, 'Transaction_Ref_Duplicates');
    }

    XLSX.writeFile(wb, 'Duplicate_Records.xlsx');
  }
}