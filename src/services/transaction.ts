import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class TransactionService {
  private api = 'http://localhost:8088/api/transactions';
  private importedApi = 'http://localhost:8088/api/imported-transactions';

  public importedData = new BehaviorSubject<any[]>([]);

  public dashboardStats = new BehaviorSubject<any>({
    matchedCount: 0,
    txnMatchCount: 0,
    amountMatchCount: 0,
    unmatchedAmount: 0,
    taxPercentMatchCount: 0,
    taxAmountMatchCount: 0
  });

  constructor(private http: HttpClient) { }

  saveImported(data: any[]) {
    // Assuming backend accepts a list of transactions at the main endpoint or a specific batch import endpoint
    // If it's a list, and the backend supports it on POST /, use that.
    // If the user said "saved in this DB table", implying he wants them to be regular transactions.
    return this.http.post(this.importedApi, data);
  }

  updateImportedData(data: any[]) {
    this.importedData.next(data);
  }

  getImportedTransactions() {
    return this.http.get<any[]>(this.importedApi);
  }

  updateImportedTransaction(id: number, data: any) {
    return this.http.put(`${this.importedApi}/${id}`, data);
  }

  getTransactions() {
    return this.http.get<any[]>(this.api);
  }

  updateDashboardStats(stats: any) {
    this.dashboardStats.next(stats);
  }

  updateTransaction(id: number, data: any) {
    return this.http.put(`${this.api}/${id}`, data);
  }
}
