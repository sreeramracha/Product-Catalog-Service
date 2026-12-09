package com.project.productcatalogservice.config;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.concurrent.ThreadLocalRandom;

import com.project.productcatalogservice.cache.MeaningSearchCacheValue;
import org.springframework.boot.cache.autoconfigure.RedisCacheManagerBuilderCustomizer;
import org.springframework.cache.annotation.CachingConfigurer;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.interceptor.CacheErrorHandler;
import org.springframework.cache.interceptor.KeyGenerator;
import org.springframework.cache.interceptor.LoggingCacheErrorHandler;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.cache.RedisCacheConfiguration;
import org.springframework.data.redis.serializer.JacksonJsonRedisSerializer;
import org.springframework.data.redis.serializer.RedisSerializationContext;

import com.project.productcatalogservice.model.Product;

import lombok.extern.slf4j.Slf4j;

@EnableCaching
@Configuration
@Slf4j 
public class CacheConfig implements CachingConfigurer {

    @Bean
    public RedisCacheManagerBuilderCustomizer productCache(){
        return builder -> builder.withCacheConfiguration("product", RedisCacheConfiguration.defaultCacheConfig()
                .prefixCacheNameWith("productcatalog:")
                .entryTtl(
                        (key, value) -> Duration.ofMinutes(10).plusSeconds(ThreadLocalRandom.current().nextInt(60))
                )
                .serializeValuesWith(
                        RedisSerializationContext.SerializationPair.fromSerializer(
                            new JacksonJsonRedisSerializer<>(Product.class)
                        )
                )
        );
    }

    @Override
    public CacheErrorHandler errorHandler() {
        return new LoggingCacheErrorHandler();
    }

    @Bean
    public RedisCacheManagerBuilderCustomizer meaningSearchCache() {
        return builder -> builder.withCacheConfiguration(
                "meaningSearch",
                RedisCacheConfiguration.defaultCacheConfig()
                        .prefixCacheNameWith("productcatalog:")
                        .entryTtl(Duration.ofMinutes(5))
                        .serializeValuesWith(
                                RedisSerializationContext.SerializationPair.fromSerializer(
                                        new JacksonJsonRedisSerializer<>(MeaningSearchCacheValue.class)
                                )
                        )
        );
    }

    @Bean("meaningSearchCacheKeyGenerator")
    public KeyGenerator meaningSearchCacheKeyGenerator() {
        return (target, method, params) ->
                URLEncoder.encode((String) params[0], StandardCharsets.UTF_8)
                        + "|" + params[1];
    }

}
