package com.project.productcatalogservice.cache;

import com.project.productcatalogservice.dto.MeaningHitDto;

import java.util.List;


public record MeaningSearchCacheValue(List<MeaningHitDto> hits) {
}