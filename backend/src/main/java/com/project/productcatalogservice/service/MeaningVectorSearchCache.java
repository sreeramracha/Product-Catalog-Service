package com.project.productcatalogservice.service;


import com.project.productcatalogservice.cache.MeaningSearchCacheValue;
import com.project.productcatalogservice.clients.EmbeddingClient;
import com.project.productcatalogservice.dto.MeaningHitDto;
import com.project.productcatalogservice.model.enums.State;
import com.project.productcatalogservice.repository.ProductRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

import java.util.Comparator;
import java.util.List;

@Service
@RequiredArgsConstructor
public class MeaningVectorSearchCache {

    private final ProductRepository productRepository;
    private final EmbeddingClient embeddingClient;

    @Cacheable(
            cacheNames = "meaningSearch",
            keyGenerator = "meaningSearchCacheKeyGenerator"
    )
    // The numbers of the sentence against the saved numbers of every product. The closest K come back.
    public MeaningSearchCacheValue search(String text, int k) {
        float[] query = embeddingClient.embed(List.of(text), "RETRIEVAL_QUERY").get(0);

        List<MeaningHitDto> hits = productRepository.findAllByState(State.ACTIVE).stream()
                .filter(product -> product.getEmbedding() != null)
                .map(product -> new MeaningHitDto(
                        product.getName(),
                        cosine(query, EmbeddingClient.toNumbers(product.getEmbedding()))
                ))
                .sorted(Comparator.comparingDouble(MeaningHitDto::score).reversed())
                .limit(k)
                .toList();

        return new MeaningSearchCacheValue(hits);
    }

    private static double cosine(float[] a, float[] b) {
        double dot = 0;
        double lengthA = 0;
        double lengthB = 0;

        for (int i = 0; i < a.length; i++) {
            dot += a[i] * b[i];
            lengthA += a[i] * a[i];
            lengthB += b[i] * b[i];
        }

        return dot / (Math.sqrt(lengthA) * Math.sqrt(lengthB));
    }
}