package com.project.productcatalogservice.service;


import com.project.productcatalogservice.dto.MeaningHitDto;
import com.project.productcatalogservice.dto.SearchRequestDto;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClientException;

import java.util.List;

@Service
@RequiredArgsConstructor
public class MeaningSearchService {

    private static final Logger log = LoggerFactory.getLogger(MeaningSearchService.class);

    private final SearchService searchService;
    private final MeaningVectorSearchCache vectorSearchCache;

    public List<MeaningHitDto> search(String text, int k) {
        try {
            return vectorSearchCache.search(text, k).hits();
        } catch (RestClientException e) {
            log.warn("Meaning search failed ({}). Using the plain search.", e.getMessage());

            SearchRequestDto request = new SearchRequestDto();
            request.setQuery(text);
            request.setSize(k);

            return searchService.search(request)
                    .map(product -> new MeaningHitDto(product.getName(), null))
                    .getContent();
        }
    }
    
}