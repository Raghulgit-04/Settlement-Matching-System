package com.settlement.demo.repository;
import org.springframework.data.jpa.repository.JpaRepository;
import com.settlement.demo.entity.ImportedTransaction;
public interface ImportedTransactionRepository
        extends JpaRepository<ImportedTransaction, Long> {
}
