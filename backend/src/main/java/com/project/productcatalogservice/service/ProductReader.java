package com.project.productcatalogservice.service;

import com.project.productcatalogservice.exceptions.ProductNotExistException;
import com.project.productcatalogservice.model.Product;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ProductReader {

    private final IProductService productService;

    @Cacheable(cacheNames = "product", key = "#id")
    public Product read(UUID id) {
        try {
            return productService.getProductById(id);
        } catch(ProductNotExistException e){
            return null;
        }
    }
}
