
package com.settlement.demo.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.math.BigDecimal;

@Entity
@Table(name = "imported_transactions")
@Data
public class ImportedTransaction {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @com.fasterxml.jackson.annotation.JsonAlias("transaction_no")
    private String transactionNo;
    private BigDecimal amount;
    @com.fasterxml.jackson.annotation.JsonAlias("tax_percent")
    private BigDecimal taxPercent;
    @com.fasterxml.jackson.annotation.JsonAlias("tax_amount")
    private BigDecimal taxAmount;
}
