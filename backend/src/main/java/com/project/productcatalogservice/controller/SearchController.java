package com.project.productcatalogservice.controller;

import com.project.productcatalogservice.dto.ProductDto;
import com.project.productcatalogservice.dto.SearchRequestDto;
import com.project.productcatalogservice.mapper.ProductMapper;
import com.project.productcatalogservice.service.SearchService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.web.PagedModel;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/products/v1/search")
@RequiredArgsConstructor
public class SearchController {

    private final SearchService searchService;
    private final ProductMapper productMapper;

    @PostMapping
    public PagedModel<ProductDto> postSearch(@RequestBody SearchRequestDto searchRequestDto) {
        return new PagedModel<>(searchService.search(searchRequestDto).map(productMapper::toDto));
    }

    @GetMapping
    public PagedModel<ProductDto> getSearch(SearchRequestDto searchRequestDto) {
        return new PagedModel<>(searchService.search(searchRequestDto).map(productMapper::toDto));
    }
}
