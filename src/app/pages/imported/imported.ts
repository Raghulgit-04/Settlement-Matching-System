import { Component, ChangeDetectorRef, OnInit, Inject, PLATFORM_ID } from '@angular/core';
import { forkJoin, Observable } from 'rxjs';
import * as XLSX from 'xlsx';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { TransactionService } from '../../../services/transaction';


@Component({
  selector: 'app-imported',
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './imported.html',
  styleUrl: './imported.css',
})
export class ImportedComponent implements OnInit {

  importedData: any[] = [];
  filteredImportedData: any[] = [];
  dbTransactions: any[] = [];
  fileName: string = '';
  searchTerm: string = '';

  constructor(
    private cdr: ChangeDetectorRef,
    private transactionService: TransactionService,
    @Inject(PLATFORM_ID) private platformId: Object
  ) { }


  displayColumns: string[] = [];

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      // Subscribe to saved imported data
      this.transactionService.importedData.subscribe(data => {
        this.importedData = data;
        this.filteredImportedData = data;
        if (data && data.length > 0) {
          this.displayColumns = Object.keys(data[0]);
        }
        this.executeMatching();
      });

      this.transactionService.getTransactions().subscribe(data => {
        this.dbTransactions = data;
        this.cdr.detectChanges(); // Ensure UI updates when data arrives
        this.calculateStats();
      });
    }
  }

  updateDisplayColumns(data: any[]) {
    if (data && data.length > 0) {
      this.displayColumns = Object.keys(data[0]);
    }
  }

  filterData(): void {
    if (!this.searchTerm) {
      this.filteredImportedData = this.importedData;
    } else {
      const term = this.searchTerm.toLowerCase();
      this.filteredImportedData = this.importedData.filter(row =>
        Object.values(row).some(val => String(val).toLowerCase().includes(term))
      );
    }
    this.cdr.detectChanges();
  }

  onFileChange(event: any): void {
    const file = event.target.files[0];
    if (!file) return;
    this.fileName = file.name;

    const reader = new FileReader();

    reader.onload = (e: any) => {

      const binaryStr = e.target.result;

      const workbook = XLSX.read(binaryStr, { type: 'binary' });

      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];

      const data = XLSX.utils.sheet_to_json(sheet);
      this.transactionService.updateImportedData(data);
      // filteredImportedData will be updated via the subscription above
      this.saveImportedData();
    };

    reader.readAsBinaryString(file);
  }

  isMatched(dbTxn: any): boolean {
    if (this.importedData.length === 0) return false;

    return this.importedData.some(importedRow => {
      // Try to find a key that looks like "amount" or "Amount"
      const amountKey = Object.keys(importedRow).find(k => k.toLowerCase().includes('amount'));
      if (amountKey) {
        // Loose comparison for amounts (string vs number)
        return importedRow[amountKey] == dbTxn.amount;
      }
      return false;
    });
  }

  isMatchForUpdate(dbTxn: any, importedRow: any): boolean {
    const amountKey = Object.keys(importedRow).find(k => k.toLowerCase().includes('amount'));
    return amountKey ? importedRow[amountKey] == dbTxn.amount : false;
  }

  isImportedRowMatched(row: any): boolean {
    if (this.dbTransactions.length === 0) return false;

    // Try to find a key that looks like "amount" or "Amount" in the imported row
    const amountKey = Object.keys(row).find(k => k.toLowerCase().includes('amount'));
    if (!amountKey) return false;

    const rowAmount = row[amountKey];

    return this.dbTransactions.some(dbTxn => dbTxn.amount == rowAmount);
  }

  isExportModalOpen: boolean = false;

  exportColumns: any[] = [
    { key: 'transactionDate', label: 'Date', selected: true },
    { key: 'amount', label: 'Amount', selected: true },
    { key: 'invoiceNo', label: 'Invoice No', selected: true },
    { key: 'transactionRefNo', label: 'Txn Ref', selected: true },
    { key: 'taxPercent', label: 'Tax %', selected: true },
    { key: 'taxAmount', label: 'Tax Amount', selected: true },
    { key: 'total', label: 'Total', selected: true }
  ];

  openExportModal(event?: Event): void {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }

    // Check if there are matches first
    const matchedCount = this.dbTransactions.filter(txn => this.isMatched(txn)).length;
    if (matchedCount === 0) {
      alert('No matched rows to export.');
      return;
    }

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

    const matchedRows = this.dbTransactions.filter(txn => this.isMatched(txn));

    const dataToExport = matchedRows.map(txn => {
      const row: any = {};
      selectedCols.forEach(col => {
        row[col.label] = txn[col.key] || '';
      });
      return row;
    });

    const ws: XLSX.WorkSheet = XLSX.utils.json_to_sheet(dataToExport);
    const wb: XLSX.WorkBook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Matched_Transactions');
    XLSX.writeFile(wb, 'Matched_Transactions.xlsx');

    this.closeExportModal();
  }

  calculateStats(): void {
    if (this.dbTransactions.length === 0 || this.importedData.length === 0) {
      // If no data, reset stats or keep existing logic (maybe 0)
      // For now, let's just return if nothing to match against
      return;
    }

    let matchedCount = 0;
    let txnMatchCount = 0; // Assuming this is same as matchedCount or total transactions? Based on HTML IDs, seems distinct.
    // "Transactions" card usually implies total count, but context says "matched rows found".
    // Let's assume txnMatchCount is total DB transactions involved in match? 
    // Or maybe just total matched. Let's make matchedCount = rows matched.
    let amountMatchCount = 0;
    let unmatchedAmount = 0;
    let taxPercentMatchCount = 0; // This might be average or sum? Usually sum of percentages is meaningless. Average?
    // Or maybe just the count of matched transactions with tax?
    // Re-reading HTML: <p>Matched Tax %</p>. Sum of tax % is weird.
    // Let's assume it's Sum of Tax Amounts?? No, card 5 is Tax Amount.
    // Let's just Sum it for now as per "attribute count" request.
    let taxAmountMatchCount = 0;

    this.dbTransactions.forEach(txn => {
      if (this.isMatched(txn)) {
        matchedCount++;
        amountMatchCount += txn.amount || 0;
        taxPercentMatchCount += txn.taxPercent || 0;
        taxAmountMatchCount += txn.taxAmount || 0;
      } else {
        unmatchedAmount += txn.amount || 0;
      }
    });

    txnMatchCount = matchedCount; // "Transactions" label in card 2 likely refers to count of matched txns

    this.transactionService.updateDashboardStats({
      matchedCount,
      txnMatchCount,
      amountMatchCount,
      unmatchedAmount,
      taxPercentMatchCount,
      taxAmountMatchCount
    });
  }

  executeMatching() {
    this.calculateStats();
    this.cdr.detectChanges();
  }





  saveImportedData() {
    const mappedData = this.importedData.map(row => this.mapToTransaction(row));
    console.log('Attempting to save imported data:', mappedData); // Debug log
    this.transactionService.saveImported(mappedData)
      .subscribe({
        next: () => {
          console.log('Imported data saved successfully');
          alert('Data saved successfully to database!');

          // 1. Fetch the newly saved imported transactions (to get their IDs)
          this.transactionService.getImportedTransactions().subscribe(savedImportedData => {
            this.importedData = savedImportedData; // Update local state with IDs

            // 2. Fetch main DB transactions to match against
            this.transactionService.getTransactions().subscribe(dbData => {
              this.dbTransactions = dbData;

              const updateObservables: Observable<any>[] = [];

              // 3. Iterate through imported data and find matches
              this.importedData.forEach(importedRow => {
                // strict check: if transaction_no is NULL or empty
                if (!importedRow.transaction_no) {
                  const matchedTxn = this.dbTransactions.find(t => this.isMatchForUpdate(t, importedRow));
                  if (matchedTxn && matchedTxn.transactionRefNo) {
                    // Found a match in main DB, and it has a ref no. Update the imported row.
                    const updatePayload = { ...importedRow, transaction_no: matchedTxn.transactionRefNo };

                    // We need the ID of the imported row to update it.
                    // Assuming the backend returns the ID in savedImportedData.
                    if (importedRow.id) {
                      const obs = this.transactionService.updateImportedTransaction(importedRow.id, updatePayload);
                      updateObservables.push(obs);
                    }
                  }
                }
              });

              // 4. Execute all updates
              if (updateObservables.length > 0) {
                console.log(`Updating ${updateObservables.length} imported rows with transaction numbers...`);
                forkJoin(updateObservables).subscribe({
                  next: () => {
                    console.log('All imported rows updated successfully.');

                    // Refresh data from server to reflect updates
                    this.transactionService.getImportedTransactions().subscribe(updatedData => {
                      this.importedData = updatedData;
                      this.updateDisplayColumns(updatedData);
                      this.filterData(); // Re-apply current filter
                      this.calculateStats();
                      this.cdr.detectChanges();
                    });
                  },
                  error: (err) => console.error('Error updating imported rows', err)
                });
              } else {
                this.calculateStats();
                this.cdr.detectChanges();
              }

            });
          });
        },
        error: (err: any) => {
          console.error('Save failed', err);
          alert('Failed to save data. Check console for details. Error: ' + (err.message || 'Unknown error'));
        }
      });
  }

  mapToTransaction(row: any): any {
    // Helper to find value case-insensitively
    const getValue = (keyPart: string) => {
      const key = Object.keys(row).find(k => k.toLowerCase().includes(keyPart.toLowerCase()));
      return key ? row[key] : null;
    };

    return {
      transactionId: getValue('Transaction ID') || getValue('ID'),
      transaction_no: getValue('Transaction ID') || getValue('Transaction Ref') || getValue('Ref'),
      transactionDate: getValue('Date') || getValue('Transaction Date'),
      amount: getValue('Amount'),
      invoiceNo: getValue('Invoice') || getValue('Invoice No'),
      transactionRefNo: getValue('Ref') || getValue('Transaction Ref'),
      taxPercent: getValue('Tax %') || getValue('Tax Percent'),
      taxAmount: getValue('Tax Amount'),
      total: getValue('Total')
    };
  }

}
