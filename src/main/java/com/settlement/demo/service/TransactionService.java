package com.settlement.demo.service;

import com.settlement.demo.entity.Transaction;
import com.settlement.demo.repository.TransactionRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class TransactionService {

    private final TransactionRepository repo;

    public TransactionService(TransactionRepository repo) {
        this.repo = repo;
    }

    public List<Transaction> findAll() {
        return repo.findAll();
    }
}
