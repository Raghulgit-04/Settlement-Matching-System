package com.settlement.demo.service;
import com.settlement.demo.entity.ImportedTransaction;
import com.settlement.demo.repository.ImportedTransactionRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class ImportedTransactionService {

    private final ImportedTransactionRepository repo;

    public ImportedTransactionService(ImportedTransactionRepository repo) {
        this.repo = repo;
    }

    public void replaceAll(List<ImportedTransaction> list) {
        repo.deleteAll();    
        repo.saveAll(list);    
    }

    public List<ImportedTransaction> findAll() {
        return repo.findAll();
    }
}

