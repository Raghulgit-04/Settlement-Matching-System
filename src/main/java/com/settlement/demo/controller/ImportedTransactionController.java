package com.settlement.demo.controller;

import org.springframework.web.bind.annotation.*;
import com.settlement.demo.entity.ImportedTransaction;
import com.settlement.demo.service.ImportedTransactionService;
import java.util.List;

@RestController
@RequestMapping("/api/imported-transactions")
@CrossOrigin("*")
public class ImportedTransactionController {

    private final ImportedTransactionService service;

    public ImportedTransactionController(ImportedTransactionService service) {
        this.service = service;
    }

    @PostMapping
    public void upload(@RequestBody List<ImportedTransaction> list) {
        service.replaceAll(list);
    }

    @GetMapping
    public List<ImportedTransaction> getAll() {
        return service.findAll();
    }
}
