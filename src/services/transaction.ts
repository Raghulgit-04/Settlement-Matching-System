import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { environment } from '../environments/environment';

@Injectable({ providedIn: 'root' })
export class TransactionService {
  private api = environment.apiBaseUrl;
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
    return this.http.get<any[]>(
      'http://localhost:8088/api/transactions'
    );
  }

  updateDashboardStats(stats: any) {
    this.dashboardStats.next(stats);
  }

  updateTransaction(id: number, data: any) {
    return this.http.put(`${this.api}/${id}`, data);
  }
  getInvoiceRecons() {
    return this.http.get<any[]>(
      `${this.api}/invoice-recon/getAllInvoiceRecons`
    );
  }

  getFinancialYearRecon() {
    return this.http.get<any[]>(
      '/brs/financial-year-recon'
    );
  }

  getAllBrsCsv() {
    return this.http.get<any[]>(`${this.api}/invoice-recon/getAllBrsCsv`);
  }

  getDashboardExceptions(fromDate?: string, toDate?: string, logId?: number) {
    let params: any = {};
    if (fromDate) params.fromDate = fromDate;
    if (toDate) params.toDate = toDate;
    if (logId) params.logId = logId;
    return this.http.get<any>(`${this.api}/invoice-recon/getDashboardExceptions`, { params });
  }
}
