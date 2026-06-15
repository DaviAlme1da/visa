package br.edu.visa.infraestructure.infraestructure.web.controllers;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import br.edu.visa.infraestructure.application.dto.Dtos;

@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Dtos.ErroResponse> handleValidation(MethodArgumentNotValidException ex) {
        String mensagem = ex.getBindingResult().getFieldErrors().stream()
            .map(e -> e.getField() + ": " + e.getDefaultMessage())
            .findFirst()
            .orElse("Dados inválidos");
        return ResponseEntity.badRequest().body(new Dtos.ErroResponse(mensagem));
    }

    @ExceptionHandler(IllegalStateException.class)
    public ResponseEntity<Dtos.ErroResponse> handleBusinessRule(IllegalStateException ex) {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(new Dtos.ErroResponse(ex.getMessage()));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Dtos.ErroResponse> handleNotFound(IllegalArgumentException ex) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(new Dtos.ErroResponse(ex.getMessage()));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<Dtos.ErroResponse> handleGeneric(Exception ex) {
        return ResponseEntity.internalServerError().body(new Dtos.ErroResponse("Erro interno: " + ex.getMessage()));
    }
}
