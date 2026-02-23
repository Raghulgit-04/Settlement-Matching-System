import { Component, OnInit, Inject, PLATFORM_ID, ChangeDetectorRef } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TransactionService } from '../../../services/transaction';

@Component({
  selector: 'app-database',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './database.html',
  styleUrl: './database.css'
})
export class DatabaseComponent implements OnInit {

  allTransactions: any[] = [];
  filteredTransactions: any[] = [];
  uniqueDates: string[] = [];
  selectedDate: string = 'ALL';
  searchTerm: string = '';

  constructor(private service: TransactionService, @Inject(PLATFORM_ID) private platformId: Object, private cdr: ChangeDetectorRef) { }

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.service.getTransactions().subscribe(data => {
        this.allTransactions = data;
        this.filteredTransactions = data;

        // Extract unique dates
        const dates = new Set(data.map(t => t.transactionDate).filter(d => d));
        this.uniqueDates = Array.from(dates).sort();

        this.cdr.detectChanges(); // Ensure UI updates immediately
      });
    }
  }

  filterTransactions(): void {
    let filtered = this.allTransactions;

    if (this.selectedDate !== 'ALL') {
      filtered = filtered.filter(txn => txn.transactionDate === this.selectedDate);
    }

    if (this.searchTerm) {
      const term = this.searchTerm.toLowerCase();
      filtered = filtered.filter(txn =>
        Object.values(txn).some(val =>
          String(val).toLowerCase().includes(term)
        )
      );
    }

    this.filteredTransactions = filtered;
  }

  isExportModalOpen: boolean = false;

  exportColumns: any[] = [
    { key: 'transactionDate', label: 'Date', selected: true },
    { key: 'amount', label: 'Amount', selected: true },
    { key: 'invoiceNo', label: 'Invoice No', selected: true },
    { key: 'transactionRefNo', label: 'Transaction Ref', selected: true },
    { key: 'taxPercent', label: 'Tax %', selected: true },
    { key: 'taxAmount', label: 'Tax Amount', selected: true },
    { key: 'total', label: 'Total', selected: true }
  ];

  openExportModal(event?: Event): void {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    console.log('Opening Export Modal');
    this.isExportModalOpen = true;
    this.cdr.detectChanges();
  }

  closeExportModal(): void {
    this.isExportModalOpen = false;
  }

  toggleColumn(col: any): void {
    col.selected = !col.selected;
  }

  downloadExport(): void {
    const selectedCols = this.exportColumns.filter(c => c.selected);
    if (selectedCols.length === 0) {
      alert('Please select at least one column to export.');
      return;
    }

    const dataToExport = this.filteredTransactions.map(txn => {
      const row: any = {};
      selectedCols.forEach(col => {
        row[col.label] = txn[col.key] || '';
      });
      return row;
    });

    this.exportToCsv(dataToExport, 'database_transactions.csv');
    this.closeExportModal();
  }

  private exportToCsv(data: any[], filename: string): void {
    if (data.length === 0) return;

    const headers = Object.keys(data[0]);
    const csvContent = [
      headers.join(','), // Header row
      ...data.map(row => headers.map(fieldName => {
        let cell = row[fieldName] === null || row[fieldName] === undefined ? '' : row[fieldName];
        cell = cell.toString().replace(/"/g, '""'); // Escape double quotes
        return `"${cell}"`; // Quote fields
      }).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', filename);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  }
}
