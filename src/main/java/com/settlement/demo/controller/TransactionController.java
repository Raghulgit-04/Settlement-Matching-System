package com.settlement.demo.controller;

import org.springframework.web.bind.annotation.*;

import com.settlement.demo.entity.Transaction;
import com.settlement.demo.service.TransactionService;
import java.util.List;

@RestController
@RequestMapping("/api/transactions")
@CrossOrigin
public class TransactionController {

    private final TransactionService service;

    public TransactionController(TransactionService service) {
        this.service = service;
    }

    @GetMapping
    public List<Transaction> getTransactions() {
        return service.findAll();
    }
}
