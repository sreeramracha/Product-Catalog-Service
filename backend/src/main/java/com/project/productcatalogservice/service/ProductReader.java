package com.project.productcatalogservice.service;

import com.project.productcatalogservice.dto.ProductDto;
import com.project.productcatalogservice.exceptions.ProductNotExistException;
import com.project.productcatalogservice.mapper.ProductMapper;
import com.project.productcatalogservice.model.Product;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ProductReader {

    private final IProductService productService;
    private final ProductMapper productMapper;

    @Cacheable(cacheNames = "product", key = "#id")
    public ProductDto read(UUID id) {
        try {
            Product product = productService.getProductById(id);
            return product == null ? null : productMapper.toDto(product);
        } catch(ProductNotExistException e){
            return null;
        }
    }
}
