import { Component, OnInit, OnDestroy, ChangeDetectorRef, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { TransactionService } from '../../../services/transaction';
import { Subscription } from 'rxjs';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-dashboard',
  imports: [CommonModule, RouterModule],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class DashboardComponent implements OnInit, OnDestroy {

  // Displayed (animated) values — public so template can access them
  displayStats: any = {
    matchedCount: 0,
    txnMatchCount: 0,
    amountMatchCount: 0,
    unmatchedAmount: 0,
    taxPercentMatchCount: 0,
    taxAmountMatchCount: 0
  };

  displayTotalAmount: number = 0;
  displayMatchPercentage: number = 0;

  // Track animation state
  cardsVisible: boolean = false;
  statsUpdating: boolean = false;

  // Internal target values (not accessed by template)
  private rawStats: any = { ...this.displayStats };
  private rawTotalAmount: number = 0;
  private rawMatchPercentage: number = 0;

  private statsSub!: Subscription;
  private animationFrames: number[] = [];
  private isBrowser: boolean;

  constructor(
    private service: TransactionService,
    private cdr: ChangeDetectorRef,
    @Inject(PLATFORM_ID) platformId: Object
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngOnInit(): void {
    // Trigger entrance animation after a short delay (browser only)
    if (this.isBrowser) {
      setTimeout(() => {
        this.cardsVisible = true;
        this.cdr.detectChanges();
      }, 100);
    } else {
      this.cardsVisible = true;
    }

    this.statsSub = this.service.dashboardStats.subscribe(data => {
      this.rawStats = data;
      this.calculateDerivedStats();

      if (this.isBrowser) {
        this.animateToNewValues();
      } else {
        // SSR: set values directly, no animation
        this.displayStats = { ...this.rawStats };
        this.displayTotalAmount = this.rawTotalAmount;
        this.displayMatchPercentage = this.rawMatchPercentage;
      }
    });
  }

  private calculateDerivedStats(): void {
    const matched = Number(this.rawStats.amountMatchCount) || 0;
    const unmatched = Number(this.rawStats.unmatchedAmount) || 0;
    this.rawTotalAmount = matched + unmatched;
    this.rawMatchPercentage = this.rawTotalAmount > 0
      ? (matched / this.rawTotalAmount) * 100
      : 0;
  }

  private animateToNewValues(): void {
    // Guard: requestAnimationFrame is not available in SSR (Node.js)
    if (typeof requestAnimationFrame === 'undefined') {
      this.displayStats = { ...this.rawStats };
      this.displayTotalAmount = this.rawTotalAmount;
      this.displayMatchPercentage = this.rawMatchPercentage;
      return;
    }
    // Cancel any running animations
    this.animationFrames.forEach(id => cancelAnimationFrame(id));
    this.animationFrames = [];

    // Trigger the "updating" pulse highlight
    this.statsUpdating = true;
    setTimeout(() => {
      this.statsUpdating = false;
      this.cdr.detectChanges();
    }, 600);

    const duration = 1200; // ms
    const startTime = performance.now();

    const startValues = { ...this.displayStats };
    const startTotal = this.displayTotalAmount;
    const startPct = this.displayMatchPercentage;

    const targetValues = { ...this.rawStats };
    const targetTotal = this.rawTotalAmount;
    const targetPct = this.rawMatchPercentage;

    // easeOutQuart: fast start, smooth finish
    const easeOutQuart = (t: number) => 1 - Math.pow(1 - t, 4);

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = easeOutQuart(progress);

      const keys = [
        'matchedCount', 'txnMatchCount', 'amountMatchCount',
        'unmatchedAmount', 'taxPercentMatchCount', 'taxAmountMatchCount'
      ];

      keys.forEach(key => {
        const from = Number(startValues[key]) || 0;
        const to = Number(targetValues[key]) || 0;
        this.displayStats[key] = Math.round(from + (to - from) * eased);
      });

      this.displayTotalAmount = Math.round(startTotal + (targetTotal - startTotal) * eased);
      this.displayMatchPercentage = parseFloat(
        (startPct + (targetPct - startPct) * eased).toFixed(1)
      );

      this.cdr.detectChanges();

      if (progress < 1) {
        const id = requestAnimationFrame(animate);
        this.animationFrames.push(id);
      }
    };

    const id = requestAnimationFrame(animate);
    this.animationFrames.push(id);
  }

  ngOnDestroy(): void {
    if (this.statsSub) this.statsSub.unsubscribe();
    if (this.isBrowser) {
      this.animationFrames.forEach(id => cancelAnimationFrame(id));
    }
  }
}
