package com.project.productcatalogservice.exceptions;

public class ProductNotExistException extends RuntimeException {

    public ProductNotExistException(String message) {
        super(message);
    }

}
